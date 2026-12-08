'use client';

import { cn } from 'cn';
import { CalendarDaysIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useSession } from '@/auth/hooks/use-session';
import { ATTENDANCE_READERS } from '@/auth/profiles';
import type { Perfil } from '@/auth/types';
import { ListPagination } from '@/components/list/list-pagination';
import { ListCard, ListEmpty, ListError, TableSkeleton } from '@/components/list/list-states';
import { RowActionsMenu, type RowAction } from '@/components/list/row-actions-menu';
import { usePagination } from '@/components/list/use-pagination';
import { MonthAgenda, type AgendaItem } from '@/components/month-agenda';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { useDialogState } from '@/hooks/use-dialog-state';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { ApiError } from '@/lib/api';
import { useActivities } from '@/queries/atividades';
import type { Activity } from '@/types/atividades';
import type { Instrument } from '@/types/instrumentos';
import type { Goal } from '@/types/metas';
import type { Project } from '@/types/projetos';
import { formatActivityWhen, formatTime, todayInBrasilia } from '@/lib/br';
import { paths } from '@/routes/paths';
import { goalLabel, goalNumber } from '@/sections/metas/goal-tree';
import { ActivityFormDialog } from '../activity-form-dialog';
import { AssistedRegistrationDialog } from '../assisted-registration-dialog';
import { RegistrationShareDialog } from '../registration-share-dialog';
import { RegistrationToggleDialog } from '../registration-toggle-dialog';
import { metaBadgeLabel, REGISTRATION_TONE_CLASS, registrationStatus } from '../format';

const EDITORS: Perfil[] = ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO'];

const VIEWS = ['LISTA', 'AGENDA'] as const;
type ActivitiesView = (typeof VIEWS)[number];
const VIEW_LABEL: Record<ActivitiesView, string> = { LISTA: 'Lista', AGENDA: 'Agenda' };

function ViewToggle({
  view,
  onChange,
}: {
  view: ActivitiesView;
  onChange: (next: ActivitiesView) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Visão das atividades"
      className="inline-flex self-start rounded-lg border bg-muted p-0.5"
    >
      {VIEWS.map((option) => (
        <Button
          key={option}
          variant={option === view ? 'outline' : 'ghost'}
          aria-pressed={option === view}
          onClick={() => onChange(option)}
          className={option === view ? 'shadow-xs' : 'text-muted-foreground'}
        >
          {VIEW_LABEL[option]}
        </Button>
      ))}
    </div>
  );
}

function loadFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta atividades.';
  }
  return 'Não foi possível carregar as atividades. Tente de novo.';
}

function Responsible({ activity }: { activity: Activity }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {activity.responsavel.nome}
      {!activity.responsavel.ativo && <Badge variant="outline">Conta desativada</Badge>}
    </span>
  );
}

function RegistrationBadge({ activity, className }: { activity: Activity; className?: string }) {
  const status = registrationStatus(activity.inscricao);
  return (
    <Badge variant="outline" className={cn(REGISTRATION_TONE_CLASS[status.tone], className)}>
      {status.label}
    </Badge>
  );
}

function RegistrationStatus({
  activity,
  openHref,
  onShare,
}: {
  activity: Activity;
  openHref?: string;
  onShare?: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-2">
      <RegistrationBadge activity={activity} />
      {activity.inscricao
        ? onShare && (
            <Button
              variant="outline"
              onClick={onShare}
              aria-label={`Divulgar a inscrição de ${activity.titulo}`}
            >
              Divulgar
            </Button>
          )
        : openHref && (
            <Link
              href={openHref}
              aria-label={`Abrir inscrição de ${activity.titulo}`}
              className={buttonVariants({ variant: 'outline' })}
            >
              Abrir inscrição
            </Link>
          )}
    </div>
  );
}

function ActivitySummary({ activity, goals }: { activity: Activity; goals: Goal[] }) {
  const metas = activity.metas.map((meta) => {
    const goal = goals.find((item) => item.id === meta.id);
    return {
      id: meta.id,
      number: goal ? goalNumber(goal) : String(meta.ordem),
      label: goal ? goalLabel(goal) : metaBadgeLabel(meta),
    };
  });
  return (
    <div className="flex flex-col gap-1">
      <span className="font-medium">{activity.titulo}</span>
      <span className="text-sm text-muted-foreground">{activity.modalidade.nome}</span>
      <div className="mt-1 flex flex-wrap gap-1">
        {metas
          .sort((a, b) => a.number.localeCompare(b.number, 'pt-BR', { numeric: true }))
          .map((meta) => (
            <Badge key={meta.id} variant="secondary">
              {meta.label}
            </Badge>
          ))}
      </div>
      <span className="text-muted-foreground md:hidden">
        {formatActivityWhen(activity)} · {activity.local}
      </span>
      <span className="text-muted-foreground md:hidden">
        <Responsible activity={activity} />
      </span>
      {/* Numa linha só, o selo mais longo alargava a tabela além do cartão no celular. */}
      <span className="mt-1 md:hidden">
        <RegistrationBadge
          activity={activity}
          className="h-auto max-w-full shrink whitespace-normal"
        />
      </span>
    </div>
  );
}

export function ProjectActivitiesSection({
  instrument,
  project,
  goals,
}: {
  instrument: Instrument;
  project: Project;
  goals: Goal[];
}) {
  const { session } = useSession();
  const activities = useActivities(project.id);
  const pagination = usePagination(activities.data);
  const form = useDialogState<{ activity: Activity | null }>();
  const registrationShare = useDialogState<{ activity: Activity }>();
  const registrationToggle = useDialogState<{ activity: Activity }>();
  const assistedRegistration = useDialogState<{ activity: Activity }>();

  const canEdit = session !== null && EDITORS.includes(session.perfil) && instrument.ativo === true;
  // Os nomes dos inscritos são da Gestão e do Núcleo Pedagógico, mesmo com o projeto inativo.
  const seesNames = session !== null && EDITORS.includes(session.perfil);
  const readsAttendance = session !== null && ATTENDANCE_READERS.includes(session.perfil);
  const recordsAttendance =
    session !== null && EDITORS.includes(session.perfil) && instrument.ativo === true;
  const hasActions = canEdit || seesNames || readsAttendance;
  const [storedView, chooseView] = useStoredChoice('cybersetor-atividades-visao', VIEWS);
  const view = storedView ?? 'LISTA';
  const today = todayInBrasilia();

  const registrationHref = (activity: Activity, aba?: 'inscritos') =>
    `${paths.dashboard.activityRegistration(instrument.id, project.id, activity.id)}${aba ? `#${aba}` : ''}`;
  const opensRegistration = (activity: Activity) =>
    canEdit || (seesNames && activity.inscricao !== null);

  const agendaItems: AgendaItem[] = (activities.data ?? []).map((activity) => ({
    id: activity.id,
    date: activity.data,
    title: activity.titulo,
    detail: activity.horaInicio
      ? `${formatTime(activity.horaInicio)} · ${activity.local}`
      : activity.local,
    href: opensRegistration(activity) ? registrationHref(activity) : undefined,
  }));

  function actionsFor(activity: Activity): RowAction[] {
    const actions: RowAction[] = [];
    if (readsAttendance && activity.data <= today) {
      actions.push({
        label: recordsAttendance ? 'Fazer chamada' : 'Ver chamada',
        href: paths.dashboard.activityAttendance(instrument.id, project.id, activity.id),
      });
    }
    if (canEdit) {
      actions.push(
        { label: 'Editar atividade', onSelect: () => form.show({ activity }) },
        {
          label: activity.inscricao ? 'Inscrição' : 'Abrir inscrição',
          href: registrationHref(activity),
        },
      );
      if (activity.inscricao) {
        actions.push(
          { label: 'Link e QR Code', onSelect: () => registrationShare.show({ activity }) },
          {
            label: activity.inscricao.aberta ? 'Encerrar inscrições' : 'Reabrir inscrições',
            onSelect: () => registrationToggle.show({ activity }),
          },
        );
      }
    }
    if (seesNames && activity.inscricao) {
      if (activity.inscricao.aberta && instrument.ativo === true) {
        actions.push({
          label: 'Nova inscrição presencial',
          onSelect: () => assistedRegistration.show({ activity }),
        });
      }
      actions.push({ label: 'Ver inscritos', href: registrationHref(activity, 'inscritos') });
    }
    return actions;
  }

  const createButton = canEdit && (
    <Button onClick={() => form.show({ activity: null })}>
      <PlusIcon data-icon="inline-start" />
      Nova atividade
    </Button>
  );

  return (
    <section className="flex flex-col gap-3" aria-labelledby="atividades-heading">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="atividades-heading" className="text-lg font-semibold">
          Atividades
        </h2>
        {createButton}
      </div>

      {instrument.ativo === false && (
        <p className="text-muted-foreground">Projeto inativo: não recebe nem altera atividades.</p>
      )}

      {activities.data && activities.data.length > 0 && (
        <ViewToggle view={view} onChange={chooseView} />
      )}

      {activities.error && !activities.data ? (
        <ListError message={loadFailure(activities.error)} />
      ) : activities.data?.length === 0 ? (
        <ListEmpty
          icon={CalendarDaysIcon}
          title="Nenhuma atividade cadastrada neste projeto"
          description="Cadastre as atividades realizadas no projeto vinculadas a modalidades e metas."
          action={createButton || undefined}
        />
      ) : view === 'AGENDA' && activities.data ? (
        <MonthAgenda
          items={agendaItems}
          today={today}
          label="Agenda das atividades"
          emptyText={(month) => `Nenhuma atividade em ${month}.`}
        />
      ) : (
        <ListCard>
          <Table aria-busy={activities.isPending}>
            <TableCaption className="sr-only">Atividades do projeto {project.codigo}.</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="px-4">
                  Atividade
                </TableHead>
                <TableHead scope="col" className="hidden md:table-cell">
                  Data, horário e local
                </TableHead>
                <TableHead scope="col" className="hidden md:table-cell">
                  Responsável
                </TableHead>
                <TableHead scope="col" className="hidden md:table-cell">
                  Inscrição
                </TableHead>
                {hasActions && (
                  <TableHead scope="col" className="w-16 px-4">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {activities.isPending ? (
                <TableSkeleton columns={hasActions ? 5 : 4} />
              ) : (
                pagination.pageRows.map((activity) => (
                  <TableRow key={activity.id}>
                    <TableCell className="px-4 py-3 whitespace-normal">
                      <ActivitySummary activity={activity} goals={goals} />
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex flex-col gap-1">
                        <span>{formatActivityWhen(activity)}</span>
                        <span className="text-muted-foreground">{activity.local}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden whitespace-normal md:table-cell">
                      <Responsible activity={activity} />
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <RegistrationStatus
                        activity={activity}
                        openHref={canEdit ? registrationHref(activity) : undefined}
                        onShare={canEdit ? () => registrationShare.show({ activity }) : undefined}
                      />
                    </TableCell>
                    {hasActions && (
                      <TableCell className="px-4 text-right">
                        {actionsFor(activity).length > 0 && (
                          <RowActionsMenu
                            label={`Ações da atividade ${activity.titulo}`}
                            actions={actionsFor(activity)}
                          />
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <ListPagination pagination={pagination} label="Paginação das atividades" />
        </ListCard>
      )}

      <ActivityFormDialog
        open={form.open}
        project={project}
        activity={form.value?.activity ?? null}
        onClose={form.close}
        onSaved={(activity) =>
          toast.add({ type: 'success', title: `Atividade "${activity.titulo}" salva` })
        }
      />

      <RegistrationToggleDialog
        activity={registrationToggle.open ? (registrationToggle.value?.activity ?? null) : null}
        onClose={registrationToggle.close}
        onDone={(message) => toast.add({ type: 'success', title: message })}
      />

      <RegistrationShareDialog
        open={registrationShare.open}
        activity={registrationShare.value?.activity ?? null}
        onClose={registrationShare.close}
      />

      <AssistedRegistrationDialog
        open={assistedRegistration.open}
        activity={assistedRegistration.value?.activity ?? null}
        onClose={assistedRegistration.close}
      />
    </section>
  );
}
