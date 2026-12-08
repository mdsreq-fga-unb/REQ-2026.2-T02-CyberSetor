'use client';

import { PlusIcon, TriangleAlertIcon } from 'lucide-react';
import { useState } from 'react';
import { useSession } from '@/auth/hooks/use-session';
import { INSTRUMENT_EDITORS } from '@/auth/profiles';
import type { Perfil } from '@/auth/types';
import { CheckList } from '@/components/check-list';
import { ListCard, ListError, TableSkeleton } from '@/components/list/list-states';
import { MatrixTable, type MatrixColumn, type MatrixGroup } from '@/components/matrix-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { ApiError } from '@/lib/api';
import { formatDate, formatDateTime, formatNumber } from '@/lib/br';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { useProjectFiles } from '@/queries/arquivos';
import { useWorkPlan } from '@/queries/plano';
import type { Instrument, SavedInstrument } from '@/types/instrumentos';
import type { Goal } from '@/types/metas';
import { sendableFolders } from '@/sections/arquivos/format';
import { InstrumentFormDialog } from '@/sections/instrumentos/instrument-form-dialog';
import { plannedText } from '@/sections/metas/format';
import { goalKind, goalLabel, goalNumber, goalTree } from '@/sections/metas/goal-tree';
import { measurementMeans } from '@/sections/metas/goal-signal';
import type { PlanVersion, RepactuatedGoal } from '@/types/plano';
import { TIPO_LABEL } from '../format';
import { PlanVersionDialog } from '../plan-version-dialog';
import { planParts, type PlanPart } from '../plan-check';

const COLUMNS = 4;

const GOAL_EDITOR: Perfil = 'PRESIDENCIA_GESTAO';

/** Ação do "Completar", ou o texto de quem completa quando o perfil não resolve a parte. */
type Completion = { run: () => void } | { hint: string } | null;

function loadFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta o plano de trabalho.';
  }
  return 'Não foi possível carregar o plano de trabalho. Tente de novo.';
}

function withUnit(value: string | number | null, unit: string | null): string {
  if (value === null) return '—';
  const shown = typeof value === 'number' ? formatNumber(value) : value;
  return unit ? `${shown} ${unit}` : shown;
}

function numberOf(projectGoals: Goal[], goal: { metaId: string; ordem: number }): string {
  const found = projectGoals.find((item) => item.id === goal.metaId);
  return found ? goalNumber(found) : String(goal.ordem);
}

function Comparison({ goals, projectGoals }: { goals: RepactuatedGoal[]; projectGoals: Goal[] }) {
  return (
    <section aria-labelledby="plano-comparativo" className="flex flex-col gap-2">
      <h3 id="plano-comparativo" className="text-sm font-semibold">
        Metas repactuadas
      </h3>
      <ListCard>
        <Table>
          <TableCaption className="sr-only">
            Previsto original, reprogramado e realizado de cada meta repactuada.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="px-4">
                Meta
              </TableHead>
              <TableHead scope="col">Original</TableHead>
              <TableHead scope="col">Reprogramado</TableHead>
              <TableHead scope="col">Realizado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {goals.map((goal) => (
              <TableRow key={goal.metaId}>
                <TableCell className="px-4 py-3 whitespace-normal">
                  {numberOf(projectGoals, goal)} · {goal.objetivo}
                </TableCell>
                <TableCell>{withUnit(goal.previstoOriginal, goal.unidade)}</TableCell>
                <TableCell>{withUnit(goal.reprogramado, goal.unidade)}</TableCell>
                <TableCell className="whitespace-normal">
                  {withUnit(goal.realizado, goal.unidade)}
                  {goal.realizadoEm && (
                    <span className="block text-muted-foreground">
                      em {formatDate(goal.realizadoEm)}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ListCard>
    </section>
  );
}

function VersionItem({ version, projectGoals }: { version: PlanVersion; projectGoals: Goal[] }) {
  const single = projectGoals.find((item) => item.id === version.metas[0]?.metaId);
  return (
    <li className="flex flex-col gap-1 p-3 text-sm">
      <span className="flex flex-wrap items-center gap-2 font-medium">
        Versão {version.numero}
        <Badge variant="secondary">{TIPO_LABEL[version.tipo]}</Badge>
      </span>
      <span>
        {version.documentoOrigem}, de {formatDate(version.dataDocumento)}
        {version.publicacao && ` · ${version.publicacao}`}
      </span>
      {version.vigenciaFimAnterior && version.vigenciaFimNova && (
        <span>
          Vigência de {formatDate(version.vigenciaFimAnterior)} para{' '}
          {formatDate(version.vigenciaFimNova)}
        </span>
      )}
      {version.justificativa && (
        <span className="text-muted-foreground">{version.justificativa}</span>
      )}
      {version.metas.length > 0 && (
        <span className="text-muted-foreground">
          {version.metas.length === 1
            ? `${single ? goalKind(single) : 'Meta'} repactuada: ${numberOf(projectGoals, version.metas[0])}`
            : `Metas repactuadas: ${version.metas.map((meta) => numberOf(projectGoals, meta)).join(', ')}`}
        </span>
      )}
      <span className="text-muted-foreground">
        Registrada por {version.registradoPor.nome}, em {formatDateTime(version.criadoEm)}
      </span>
    </li>
  );
}

const PLAN_VIEWS = ['MATRIZ', 'DOCUMENTO'] as const;
type PlanView = (typeof PLAN_VIEWS)[number];

const MATRIX_COLUMNS: MatrixColumn[] = [
  { key: 'numero', label: 'Nº' },
  { key: 'descricao', label: 'Meta e etapa', wide: true },
  { key: 'indicador', label: 'Indicador', wide: true },
  { key: 'planejado', label: 'Planejado' },
  { key: 'periodo', label: 'Período' },
  { key: 'equipe', label: 'Equipe' },
  { key: 'meios', label: 'Meios de aferição', wide: true },
];

function Missing({ children }: { children: string }) {
  return <span className="text-warning-strong">{children}</span>;
}

function period(goal: Goal) {
  if (!goal.periodoInicio || !goal.periodoFim) return <Missing>sem início ou término</Missing>;
  return `${formatDate(goal.periodoInicio)} a ${formatDate(goal.periodoFim)}`;
}

function means(goal: Goal) {
  const items = measurementMeans(goal.formaComprovacao);
  if (items.length === 0) return <Missing>não informado</Missing>;
  return (
    <span className="flex flex-wrap gap-1">
      {items.map((item) => (
        <Badge key={item} variant="outline" className="h-auto max-w-full shrink whitespace-normal">
          {item}
        </Badge>
      ))}
    </span>
  );
}

export interface PlanActions {
  onEditGoal: (goal: Goal) => void;
  onNewGoal: () => void;
  onNewStep: (goal: Goal) => void;
  onPasteSteps: (goal: Goal) => void;
  /** Abre o envio do PDF do plano assinado, quando o perfil envia para Documentos de gestão. */
  onAttachPlan?: () => void;
}

function matrixGroups(goals: Goal[], canEdit: boolean, actions?: PlanActions): MatrixGroup[] {
  return goalTree(goals).map(({ goal, steps }) => {
    const rows = steps.length > 0 ? steps : [goal];
    return {
      id: goal.id,
      title: `Meta ${goalNumber(goal)} · ${goal.objetivo}`,
      aside:
        steps.length === 0
          ? 'sem etapas'
          : steps.length === 1
            ? '1 etapa'
            : `${steps.length} etapas`,
      rows: rows.map((row) => ({
        id: row.id,
        cells: {
          numero: goalNumber(row),
          descricao:
            row === goal ? (
              <span className="text-muted-foreground">
                A meta não tem etapas: os dados ficam nela
              </span>
            ) : (
              row.objetivo
            ),
          indicador: row.indicador ?? <Missing>não informado</Missing>,
          planejado:
            [plannedText(row.parametroPlanejado), row.unidade].filter(Boolean).join(' ') || '—',
          periodo: period(row),
          equipe: row.setor?.nome ?? <Missing>sem equipe</Missing>,
          meios: means(row),
        },
        action:
          canEdit && actions ? (
            <Button
              variant="ghost"

              aria-label={`Editar ${goalLabel(row).toLowerCase()}`}
              onClick={() => actions.onEditGoal(row)}
            >
              Editar
            </Button>
          ) : undefined,
      })),
      footer:
        canEdit && actions && !goal.resultado ? (
          <span className="flex flex-wrap gap-2 py-1">
            <Button variant="outline" onClick={() => actions.onNewStep(goal)}>
              Adicionar etapa
            </Button>
            <Button variant="outline" onClick={() => actions.onPasteSteps(goal)}>
              Colar várias etapas
            </Button>
          </span>
        ) : undefined,
    };
  });
}

function PlanCheck({
  parts,
  complete,
}: {
  parts: PlanPart[];
  complete: (part: PlanPart) => Completion;
}) {
  const done = parts.filter((part) => part.done).length;
  return (
    <section aria-labelledby="plano-conferencia" className="flex flex-col gap-2">
      <h3 id="plano-conferencia" className="text-sm font-semibold">
        Conferência do plano ·{' '}
        {done === parts.length ? 'completo' : `${done} de ${parts.length} partes`}
      </h3>
      <CheckList
        label="Partes do plano de trabalho"
        items={parts.map((part) => {
          const action = part.done ? null : complete(part);
          return {
            id: part.id,
            label: part.title,
            done: part.done,
            missing: !part.done,
            note: part.note,
            action: !action ? null : 'hint' in action ? (
              <span className="shrink-0 text-sm text-muted-foreground">{action.hint}</span>
            ) : (
              <Button
                variant="link"
                aria-label={`Completar ${part.title.toLowerCase()}`}
                onClick={action.run}
              >
                Completar
              </Button>
            ),
          };
        })}
      />
    </section>
  );
}

/**
 * Plano de trabalho do projeto: conferência das partes, matriz das metas e etapas, versões e
 * comparativo das metas repactuadas.
 */
export function ProjectPlanSection({
  projectId,
  goals,
  canRegister,
  instrument,
  readsManagementFiles = false,
  actions,
}: {
  projectId: string;
  goals: Goal[];
  canRegister: boolean;
  instrument?: Instrument;
  readsManagementFiles?: boolean;
  actions?: PlanActions;
}) {
  const plan = useWorkPlan(projectId);
  const perfil = useSession().session?.perfil as Perfil | undefined;
  const [registering, setRegistering] = useState(false);
  const [editingInstrument, setEditingInstrument] = useState(false);
  const [storedView, chooseView] = useStoredChoice('cybersetor-plano-visao', PLAN_VIEWS);
  const view: PlanView = storedView ?? 'MATRIZ';
  const files = useProjectFiles(projectId, undefined, readsManagementFiles);
  const parts = planParts({
    instrument,
    goals,
    files: readsManagementFiles ? (files.data ?? []) : undefined,
  });
  const canEditGoals = canRegister && !!actions;

  const canEditInstrument = !!instrument && !!perfil && INSTRUMENT_EDITORS.includes(perfil);

  // Quem é do perfil certo, mas não pode agir agora (projeto encerrado), não recebe texto.
  const complete = (part: PlanPart): Completion => {
    if (part.id === 'IDENTIFICACAO') {
      if (canEditInstrument) return { run: () => setEditingInstrument(true) };
      return perfil && INSTRUMENT_EDITORS.includes(perfil) ? null : { hint: 'a gestão completa' };
    }
    if (part.id === 'PLANO_ASSINADO') {
      if (actions?.onAttachPlan) return { run: actions.onAttachPlan };
      return sendableFolders(perfil).includes('DOCUMENTOS_GESTAO')
        ? null
        : { hint: 'a gestão ou o Núcleo anexa' };
    }
    if (canEditGoals && actions) {
      return {
        run: () => {
          chooseView(null);
          if (part.firstMissing) actions.onEditGoal(part.firstMissing);
          else if (goals.length === 0) actions.onNewGoal();
        },
      };
    }
    return perfil === GOAL_EDITOR ? null : { hint: 'a gestão completa' };
  };

  function instrumentSaved({ instrumento, numeroProcessoRepetido }: SavedInstrument) {
    toast.add(
      numeroProcessoRepetido
        ? {
            type: 'warning',
            title: 'Projeto salvo',
            description: `Outro projeto já usa o processo SEI ${instrumento.numeroProcesso}.`,
          }
        : { type: 'success', title: 'Projeto salvo' },
    );
  }
  const outside = goals.filter((goal) => plan.data?.foraDaVigencia.includes(goal.id));
  const kinds = new Set(outside.map(goalKind));
  const outsideKinds = kinds.size > 1 ? 'metas e etapas' : kinds.has('Etapa') ? 'etapas' : 'metas';

  return (
    <section className="flex flex-col gap-4" aria-labelledby="plano-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="plano-heading" className="text-lg font-semibold">
            Plano de trabalho
          </h2>
          <p className="text-sm text-muted-foreground">
            Cada termo aditivo, apostila ou ofício gera uma nova versão; o que foi pactuado antes
            fica preservado.
          </p>
        </div>
        {canRegister && (
          <Button onClick={() => setRegistering(true)}>
            Registrar aditivo, apostila ou ofício
          </Button>
        )}
      </div>

      <PlanCheck parts={parts} complete={complete} />

      <div role="group" aria-label="Visão do plano" className="flex flex-wrap gap-2">
        {PLAN_VIEWS.map((option) => (
          <Button
            key={option}
            variant={option === view ? 'secondary' : 'ghost'}
            aria-pressed={option === view}
            onClick={() => chooseView(option === 'MATRIZ' ? null : option)}
          >
            {option === 'MATRIZ' ? 'Matriz' : 'Documento e versões'}
          </Button>
        ))}
      </div>

      {view === 'MATRIZ' ? (
        <section aria-labelledby="plano-matriz" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="plano-matriz" className="text-sm font-semibold">
              Metas, etapas e cronograma
            </h3>
            {canEditGoals && actions && goals.length > 0 && (
              <Button variant="outline" onClick={actions.onNewGoal}>
                <PlusIcon data-icon="inline-start" />
                Nova meta
              </Button>
            )}
          </div>
          {goals.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-xl border p-4 text-sm">
              <p className="text-muted-foreground">
                O plano ainda não tem metas. Cadastre a primeira meta e depois cole as etapas do
                quadro de etapas do plano assinado.
              </p>
              {canEditGoals && actions && (
                <Button onClick={actions.onNewGoal}>
                  <PlusIcon data-icon="inline-start" />
                  Nova meta
                </Button>
              )}
            </div>
          ) : (
            <MatrixTable
              caption="Metas e etapas do plano de trabalho, com indicador, período, equipe e meios de aferição."
              columns={MATRIX_COLUMNS}
              groups={matrixGroups(goals, canEditGoals, actions)}
              withActions={canEditGoals}
            />
          )}
        </section>
      ) : plan.error && !plan.data ? (
        <div className="flex flex-col gap-3">
          <ListError message={loadFailure(plan.error)} />
          <Button variant="outline" className="self-start" onClick={() => void plan.refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : plan.isPending ? (
        <ListCard>
          <Table aria-busy="true">
            <TableBody>
              <TableSkeleton columns={COLUMNS} rows={2} />
            </TableBody>
          </Table>
        </ListCard>
      ) : (
        <>
          {outside.length > 0 && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-warning/60 bg-warning/10 p-3 text-sm"
            >
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>
                {outside.length === 1
                  ? `A ${goalLabel(outside[0]).toLowerCase()} tem prazo fora da vigência e precisa de revisão.`
                  : `As ${outsideKinds} ${outside.map(goalNumber).join(', ')} têm prazo fora da vigência e precisam de revisão.`}
              </p>
            </div>
          )}
          {plan.data.repactuadas.length > 0 && (
            <Comparison goals={plan.data.repactuadas} projectGoals={goals} />
          )}
          <section aria-labelledby="plano-versoes" className="flex flex-col gap-2">
            <h3 id="plano-versoes" className="text-sm font-semibold">
              Versões do plano
            </h3>
            <ul className="flex flex-col divide-y rounded-lg border">
              {plan.data.versoes.map((version) => (
                <VersionItem key={version.id} version={version} projectGoals={goals} />
              ))}
              <li className="p-3 text-sm">
                <span className="font-medium">Versão 1</span> · Pactuação original
              </li>
            </ul>
          </section>
        </>
      )}

      {instrument && (
        <InstrumentFormDialog
          open={editingInstrument}
          instrument={instrument}
          focusField="numeroInstrumento"
          onClose={() => setEditingInstrument(false)}
          onSaved={instrumentSaved}
        />
      )}

      {registering && (
        <PlanVersionDialog
          projectId={projectId}
          goals={goals}
          onClose={() => setRegistering(false)}
          onSaved={(numero) =>
            toast.add({ type: 'success', title: `Versão ${numero} do plano registrada` })
          }
        />
      )}
    </section>
  );
}
