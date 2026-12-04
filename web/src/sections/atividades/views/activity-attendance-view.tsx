'use client';

import { ArrowLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useSession } from '@/auth/hooks/use-session';
import type { Perfil } from '@/auth/types';
import { AttendanceList } from '@/components/attendance-list';
import { ListError } from '@/components/list/list-states';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import { useBreadcrumbs } from '@/layouts/dashboard/breadcrumbs';
import { ApiError } from '@/lib/api';
import { formatActivityWhen, formatDate, formatDayMonth, todayInBrasilia } from '@/lib/br';
import { useActivities } from '@/queries/atividades';
import { useAttendance, useSaveAttendance } from '@/queries/chamada';
import { useRegistrationList } from '@/queries/inscricoes';
import { useInstrument } from '@/queries/instrumentos';
import { useProject, useProjects } from '@/queries/projetos';
import { paths } from '@/routes/paths';
import { instrumentName } from '@/sections/instrumentos/format';
import type { Activity } from '@/types/atividades';
import type { Attendance } from '@/types/chamada';
import {
  attendanceRows,
  initialPresence,
  marksToSend,
  type AttendanceRow,
  type WalkIn,
} from '../attendance';

const EDITORS: Perfil[] = ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO'];
const MIN_JUSTIFICATION = 5;
const MAX_JUSTIFICATION = 500;

function loadFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta a chamada das atividades.';
  }
  return 'Não foi possível carregar a chamada. Tente de novo.';
}

function saveFailure(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível falar com o servidor. Tente de novo.';
  if (error.code === 'ATTENDANCE_ID_CONFLICT') {
    return 'A chamada mudou em outro aparelho. Ela foi recarregada: confira e salve de novo.';
  }
  if (error.code === 'INVALID_REGISTRATION') {
    return 'Uma das inscrições foi cancelada nesse meio-tempo. A lista foi recarregada.';
  }
  if (error.code === 'MARKED_IN_FUTURE') {
    return 'A hora do aparelho está adiantada. Acerte o relógio do aparelho e salve de novo.';
  }
  if (error.code === 'MARKED_BEFORE_ACTIVITY') {
    return 'A chamada só pode ser feita a partir do dia da atividade.';
  }
  if (error.code === 'INSTRUMENT_INACTIVE') return 'O projeto está inativo e a chamada não muda.';
  if (error.status === 404) return 'A atividade não foi encontrada. Volte às atividades.';
  if (error.status === 403) return 'O seu perfil não registra a chamada.';
  return 'Não foi possível salvar a chamada. Tente de novo.';
}

function SavedSummary({ attendance }: { attendance: Attendance }) {
  const total = attendance.presentes + attendance.ausentes;
  const last = [...attendance.registros].sort((a, b) => b.marcadoEm.localeCompare(a.marcadoEm))[0];
  const late = attendance.registros.find((record) => record.extemporanea && record.justificativa);
  return (
    <section
      aria-labelledby="chamada-feita"
      className="flex flex-col gap-1 rounded-lg border bg-card p-4"
    >
      <h2 id="chamada-feita" className="text-base font-semibold">
        Chamada registrada
      </h2>
      <p className="text-sm tabular-nums">
        <strong>
          {attendance.presentes} de {total}
        </strong>{' '}
        presentes
        {last && (
          <span className="text-muted-foreground">
            {' '}
            · registrada por {last.registradoPor.nome} em {formatDayMonth(last.marcadoEm)}
          </span>
        )}
      </p>
      {late && (
        <p className="text-sm text-muted-foreground">
          Lançada fora do dia. Justificativa: {late.justificativa}
        </p>
      )}
    </section>
  );
}

function AttendanceForm({
  activity,
  attendance,
  rowsBase,
  late,
  onReload,
}: {
  activity: Activity;
  attendance: Attendance;
  rowsBase: (walkIns: readonly WalkIn[]) => AttendanceRow[];
  late: boolean;
  onReload: () => void;
}) {
  const save = useSaveAttendance(activity.id);
  const [walkIns, setWalkIns] = useState<WalkIn[]>([]);
  const [edits, setEdits] = useState<Record<string, boolean>>({});
  const [justificativa, setJustificativa] = useState('');
  const [justificationError, setJustificationError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const rows = rowsBase(walkIns);
  const present = { ...initialPresence(rows), ...edits };
  const done = attendance.presentes + attendance.ausentes > 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFailure(null);
    const untouched = Object.keys(edits).length === 0 && walkIns.length === 0;
    const registros = marksToSend(rows, present, new Date().toISOString(), () =>
      crypto.randomUUID(),
    );
    if (registros.length === 0 || (!done && untouched)) {
      setFailure(done ? 'Nada mudou na chamada.' : 'Marque quem veio antes de salvar.');
      return;
    }
    const text = justificativa.trim();
    if (late && (text.length < MIN_JUSTIFICATION || text.length > MAX_JUSTIFICATION)) {
      setJustificationError(
        text.length > MAX_JUSTIFICATION
          ? `Use no máximo ${MAX_JUSTIFICATION} caracteres.`
          : 'Escreva por que a chamada não foi registrada no dia.',
      );
      return;
    }
    setJustificationError(null);
    try {
      const saved = await save.mutateAsync({ registros, ...(late && { justificativa: text }) });
      setWalkIns([]);
      setEdits({});
      setJustificativa('');
      toast.add({
        type: 'success',
        title: `Chamada salva: ${saved.presentes} ${saved.presentes === 1 ? 'presente' : 'presentes'}`,
      });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'JUSTIFICATION_REQUIRED') {
        if (late) setJustificationError('Escreva por que a chamada não foi registrada no dia.');
        else
          setFailure('O dia da atividade já passou. Recarregue a página e justifique a chamada.');
        return;
      }
      if (
        error instanceof ApiError &&
        (error.code === 'ATTENDANCE_ID_CONFLICT' || error.code === 'INVALID_REGISTRATION')
      ) {
        onReload();
      }
      setFailure(saveFailure(error));
    }
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      <AttendanceList
        people={rows.map((row) => ({
          key: row.key,
          nome: row.nome,
          semInscricao: row.semInscricao,
          removable: row.removable,
        }))}
        present={present}
        onToggle={(key, checked) => setEdits((current) => ({ ...current, [key]: checked }))}
        onMarkAll={() =>
          setEdits((current) => ({
            ...current,
            ...Object.fromEntries(rows.map((row) => [row.key, true])),
          }))
        }
        onAddWalkIn={(nome) =>
          setWalkIns((current) => [...current, { id: crypto.randomUUID(), nome }])
        }
        onRemove={(key) =>
          setWalkIns((current) => current.filter((item) => `n:${item.id}` !== key))
        }
        disabled={save.isPending}
        emptyText="Nenhuma inscrição confirmada aparece aqui. Inclua pelo nome quem veio."
      />
      {late && (
        <div className="flex flex-col gap-2">
          <label htmlFor="chamada-justificativa" className="text-sm font-medium">
            Justificativa: a chamada é de {formatDate(activity.data)}
          </label>
          <Textarea
            id="chamada-justificativa"
            rows={3}
            maxLength={MAX_JUSTIFICATION}
            value={justificativa}
            placeholder="Por que a presença não foi registrada no dia"
            aria-invalid={justificationError ? true : undefined}
            aria-describedby={justificationError ? 'chamada-justificativa-erro' : undefined}
            onChange={(event) => setJustificativa(event.target.value)}
          />
          {justificationError && (
            <p id="chamada-justificativa-erro" className="text-sm text-destructive">
              {justificationError}
            </p>
          )}
        </div>
      )}
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
      <Button type="submit" className="self-start" disabled={save.isPending}>
        {save.isPending ? 'Salvando…' : done ? 'Salvar correção' : 'Salvar chamada'}
      </Button>
    </form>
  );
}

/** Chamada da atividade: quem veio, pela lista de inscritos e pelo nome de quem veio sem inscrição. */
export function ActivityAttendanceView({
  instrumentId,
  projectId,
  activityId,
}: {
  instrumentId: string;
  projectId: string;
  activityId: string;
}) {
  const { session } = useSession();
  const instrument = useInstrument(instrumentId);
  const project = useProject(projectId);
  const parts = useProjects(instrumentId);
  const activities = useActivities(projectId);
  const activity = activities.data?.find((item) => item.id === activityId);
  const perfil = session?.perfil as Perfil | undefined;
  const attendance = useAttendance(activityId, !!activity);
  // Só a Gestão e o Núcleo Pedagógico leem a lista de inscritos; os demais partem da chamada guardada.
  const readsNames = !!perfil && EDITORS.includes(perfil);
  const readsRegistrations = readsNames && !!activity?.inscricao;
  const registrations = useRegistrationList(activityId, '', readsRegistrations);
  const today = todayInBrasilia();

  const singlePart = parts.data?.length === 1;
  const projectName =
    singlePart && instrument.data
      ? instrumentName(instrument.data, project.data?.titulo)
      : project.data?.titulo;
  const projectHref = paths.dashboard.project(instrumentId, projectId);
  const activitiesHref = `${projectHref}#atividades`;

  useBreadcrumbs([
    { label: 'Início', href: paths.dashboard.root },
    { label: 'Projetos', href: paths.dashboard.instruments },
    ...(singlePart || !instrument.data
      ? []
      : [
          {
            label: instrumentName(instrument.data),
            href: paths.dashboard.instrument(instrumentId),
          },
        ]),
    { label: projectName ?? 'Projeto', href: projectHref },
    {
      label: activity
        ? `${activity.titulo}, ${formatDate(activity.data).slice(0, 5)}`
        : 'Atividade',
      href: activitiesHref,
    },
    { label: 'Chamada' },
  ]);

  const back = (
    <Link
      href={activitiesHref}
      className="flex min-h-12 items-center gap-2 self-start rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
    >
      <ArrowLeftIcon className="size-4 shrink-0" />
      Atividades
    </Link>
  );

  if (activities.error && !activities.data) {
    return (
      <>
        {back}
        <ListError message={loadFailure(activities.error)} />
      </>
    );
  }
  const misplaced = project.data && project.data.instrumentoId !== instrumentId;
  if (misplaced) {
    return (
      <>
        {back}
        <ListError message="Projeto não encontrado." />
      </>
    );
  }

  if (activities.data && !activity) {
    return (
      <>
        {back}
        <ListError message="Atividade não encontrada neste projeto." />
      </>
    );
  }
  if (!activity || attendance.isPending || (readsRegistrations && registrations.isPending)) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando a chamada">
        <Skeleton className="h-8 w-full max-w-md" />
        <Skeleton className="h-4 w-full max-w-xs" />
        <Skeleton className="h-12 w-full max-w-lg" />
        <Skeleton className="h-12 w-full max-w-lg" />
      </div>
    );
  }

  const header = (
    <div className="flex flex-col gap-3">
      {back}
      <PageHeader
        title={`Chamada: ${activity.titulo}`}
        description={`${formatActivityWhen(activity)} · ${activity.local}`}
      />
    </div>
  );

  if (attendance.isError) {
    return (
      <>
        {header}
        <ListError message={loadFailure(attendance.error)} />
        <Button variant="outline" className="self-start" onClick={() => void attendance.refetch()}>
          Tentar de novo
        </Button>
      </>
    );
  }

  const data = attendance.data;
  const done = data.presentes + data.ausentes > 0;
  const active = instrument.data?.ativo === true;
  const records = !!perfil && EDITORS.includes(perfil) && active;
  const before = today < activity.data;
  const late = today > activity.data;
  const confirmed = (registrations.data?.inscricoes ?? []).filter(
    (person) => person.situacao === 'CONFIRMADA',
  );

  return (
    <>
      {header}
      {late && !done && (
        <Badge variant="warning" className="self-start">
          Fora do dia: pede justificativa
        </Badge>
      )}
      {instrument.data && !active && (
        <p className="text-muted-foreground">
          Projeto inativo: a chamada pode ser consultada, mas não alterada.
        </p>
      )}
      {readsNames && instrument.isError && !instrument.data && (
        <p role="alert" className="text-destructive">
          Não foi possível carregar os dados do projeto: a chamada fica só para consulta. Recarregue
          a página.
        </p>
      )}
      {done ? (
        <SavedSummary attendance={data} />
      ) : (
        <p className="text-muted-foreground">Ainda sem chamada no sistema.</p>
      )}

      {!data.nomesVisiveis ? (
        <p className="text-muted-foreground">
          O seu perfil vê só os totais da chamada, sem os nomes.
        </p>
      ) : before ? (
        <p className="text-muted-foreground">
          A chamada abre no dia da atividade, {formatDate(activity.data)}.
        </p>
      ) : records ? (
        <section aria-labelledby="chamada-lista" className="flex flex-col gap-3">
          <h2 id="chamada-lista" className="text-lg font-semibold">
            {done ? 'Corrigir a chamada' : 'Fazer a chamada'}
          </h2>
          {registrations.isError && (
            <p role="alert" className="text-sm text-destructive">
              Não foi possível carregar os inscritos. Recarregue a página.
            </p>
          )}
          {!readsNames && activity.inscricao && (
            <p className="text-sm text-muted-foreground">
              A lista dos inscritos fica com a Gestão e o Núcleo Pedagógico. Aqui aparecem quem já
              está na chamada e quem você incluir pelo nome.
            </p>
          )}
          <AttendanceForm
            activity={activity}
            attendance={data}
            rowsBase={(walkIns) => attendanceRows(confirmed, data, walkIns)}
            late={late}
            onReload={() => {
              void attendance.refetch();
              if (readsRegistrations) void registrations.refetch();
            }}
          />
        </section>
      ) : (
        done && (
          <section aria-labelledby="quem-esteve" className="flex flex-col gap-2">
            <h2 id="quem-esteve" className="text-lg font-semibold">
              Quem esteve
            </h2>
            <ul className="divide-y rounded-lg border">
              {data.registros
                .filter((record) => record.presente)
                .map((record) => (
                  <li key={record.id} className="flex flex-wrap items-center gap-2 px-3 py-3">
                    {record.nome}
                    {record.semInscricao && <Badge variant="outline">sem inscrição</Badge>}
                  </li>
                ))}
            </ul>
          </section>
        )
      )}
    </>
  );
}
