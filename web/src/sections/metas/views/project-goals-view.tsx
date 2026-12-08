'use client';

import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  ClockIcon,
  ListFilterIcon,
  PlusIcon,
  TargetIcon,
  UserXIcon,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from '@/auth/hooks/use-session';
import { REPORT_READERS } from '@/auth/profiles';
import type { Perfil } from '@/auth/types';
import { ListPagination } from '@/components/list/list-pagination';
import { ListCard, ListEmpty, ListError, TableSkeleton } from '@/components/list/list-states';
import { RowActionsMenu, type RowAction } from '@/components/list/row-actions-menu';
import { usePagination } from '@/components/list/use-pagination';
import { DetailLayout, DetailPanel } from '@/components/detail-panel';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsCount, TabsList, TabsPanel, TabsTab } from '@/components/ui/tabs';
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
import { useIsMobile } from '@/hooks/use-mobile';
import { useHashTab } from '@/hooks/use-hash-tab';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { ApiError } from '@/lib/api';
import { useInstrument } from '@/queries/instrumentos';
import { useGoals } from '@/queries/metas';
import { useProject } from '@/queries/projetos';
import { useRequirements } from '@/queries/requisitos';
import { useActivities } from '@/queries/atividades';
import { useReports } from '@/queries/relatorios';
import { useCurrentUser } from '@/queries/sessao';
import { useBreadcrumbs } from '@/layouts/dashboard/breadcrumbs';
import { paths } from '@/routes/paths';
import { ProjectActivitiesSection } from '@/sections/atividades/views/project-activities-section';
import { ProjectIndicatorsSection } from '@/sections/indicadores/views/project-indicators-section';
import { ProjectPlanSection } from '@/sections/plano/views/project-plan-section';
import { ProjectDeadlinesSection } from '@/sections/prazos/views/project-deadlines-section';
import { ProjectReportsSection } from '@/sections/relatorios/views/project-reports-section';
import { ProjectReportWizard } from '@/sections/relatorios/views/project-report-wizard';
import { FileRemovalDialog } from '@/sections/arquivos/file-removal-dialog';
import { FileUploadDialog, type UploadDefaults } from '@/sections/arquivos/file-upload-dialog';
import { sendableFolders, visibleFolders } from '@/sections/arquivos/format';
import { GoalEvidenceDialog } from '@/sections/arquivos/goal-evidence-dialog';
import { ProjectFilesSection } from '@/sections/arquivos/views/project-files-section';
import type { Pasta, ProjectFile } from '@/types/arquivos';
import type { Goal } from '@/types/metas';
import type { Project } from '@/types/projetos';
import { formatDate, todayInBrasilia } from '@/lib/br';
import { instrumentName } from '../../instrumentos/format';
import { InstrumentSituationBadge } from '../../instrumentos/instrument-situation-badge';
import { ProjectOverview } from '../../projetos/project-overview';
import { PARTS_PARAM } from '../../projetos/views/instrument-projects-view';
import { useProjects } from '@/queries/projetos';
import {
  DEADLINE_ALERTS,
  SITUATIONS,
  SITUATION_ORDER,
  missingText,
  plannedText,
  requirementLabel,
  resultText,
} from '../format';
import {
  FILTER_LABELS,
  GOAL_FILTERS,
  defaultFilter,
  filtersFor,
  matches,
  type GoalFilter,
} from '../goal-filters';
import { GoalDetail } from '../goal-detail';
import { GoalFormDialog } from '../goal-form-dialog';
import { GoalForwardDialog } from '../goal-forward-dialog';
import { GoalResultDialog } from '../goal-result-dialog';
import { GoalSituationDialog } from '../goal-situation-dialog';
import { GoalStepsDialog } from '../goal-steps-dialog';
import type { GoalSignal } from '../goal-signal';
import {
  goalLabel,
  goalNumber,
  goalTree,
  leafSignal,
  leaves,
  nodeSignal,
  type GoalNode,
} from '../goal-tree';

function loadFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta projetos nem metas.';
  }
  if (error instanceof ApiError && error.status === 404) return 'Projeto não encontrado.';
  return 'Não foi possível carregar o projeto. Tente de novo.';
}

function period(start: string | null, end: string | null): string {
  if (!start && !end) return 'Período a definir';
  return `${start ? formatDate(start) : '…'} a ${end ? formatDate(end) : '…'}`;
}

function measure(goal: Goal): string | null {
  return [plannedText(goal.parametroPlanejado), goal.unidade].filter(Boolean).join(' ') || null;
}

function ProjectSummary({ project }: { project: Project }) {
  return (
    <div className="flex flex-col gap-1 text-muted-foreground">
      <span className="flex flex-wrap items-center gap-2">
        Coordenação {project.coordenador.nome}
        {!project.coordenador.ativo && <Badge variant="outline">Conta desativada</Badge>}
      </span>
      <span>
        Execução {formatDate(project.inicio)} a {formatDate(project.fim)}
      </span>
    </div>
  );
}

function DeadlineBadge({ goal }: { goal: Goal }) {
  if (!goal.alertaPrazo) return null;
  const overdue = goal.alertaPrazo === 'VENCIDA';
  const Icon = overdue ? AlertTriangleIcon : ClockIcon;
  return (
    <Badge variant={overdue ? 'destructive' : 'outline'}>
      <Icon data-icon="inline-start" />
      {DEADLINE_ALERTS[goal.alertaPrazo]}
    </Badge>
  );
}

function Deadline({ goal }: { goal: Goal }) {
  return (
    <span className="flex flex-col items-start gap-1">
      <span>{period(goal.periodoInicio, goal.periodoFim)}</span>
      <DeadlineBadge goal={goal} />
    </span>
  );
}

function Owner({ goal }: { goal: Goal }) {
  return (
    <span className="flex flex-wrap items-center gap-2 text-muted-foreground">
      {goal.responsavel ? (
        `Responsável: ${goal.responsavel.nome}`
      ) : (
        <Badge variant="outline">
          <UserXIcon data-icon="inline-start" />
          Sem responsável
        </Badge>
      )}
      {goal.responsavel && !goal.responsavel.ativo && (
        <Badge variant="outline">Conta desativada</Badge>
      )}
      {goal.setor && <span>Equipe: {goal.setor.nome}</span>}
    </span>
  );
}

const VIEWS = ['LISTA', 'EQUIPE', 'QUADRO'] as const;
type GoalView = (typeof VIEWS)[number];

const VIEW_LABEL: Record<GoalView, string> = {
  LISTA: 'Por meta',
  EQUIPE: 'Por equipe',
  QUADRO: 'Quadro',
};

function byTeam(goals: Goal[]): { id: string; nome: string; goals: Goal[] }[] {
  const groups = new Map<string, { id: string; nome: string; goals: Goal[] }>();
  for (const goal of goals) {
    const id = goal.setor?.id ?? '';
    const group = groups.get(id) ?? { id, nome: goal.setor?.nome ?? 'Sem equipe', goals: [] };
    group.goals.push(goal);
    groups.set(id, group);
  }
  return [...groups.values()].sort(
    (a, b) => Number(a.id === '') - Number(b.id === '') || a.nome.localeCompare(b.nome, 'pt-BR'),
  );
}

function GoalsByTeam({
  goals,
  fim,
  actionsFor,
  onOpen,
}: {
  goals: Goal[];
  fim?: string;
  actionsFor: (goal: Goal) => RowAction[];
  onOpen: (goal: Goal) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {byTeam(goals).map((group) => (
        <section
          key={group.id || 'sem-equipe'}
          aria-labelledby={`equipe-${group.id || 'sem-equipe'}`}
          className="flex flex-col gap-2"
        >
          <h3 id={`equipe-${group.id || 'sem-equipe'}`} className="font-semibold">
            {group.nome} ({group.goals.length})
          </h3>
          <ListCard>
            <ul className="divide-y">
              {group.goals.map((goal) => (
                <li key={goal.id} className="flex items-start justify-between gap-2 px-4 py-3">
                  <GoalSummary goal={goal} fim={fim} onOpen={onOpen} />
                  {actionsFor(goal).length > 0 && (
                    <RowActionsMenu
                      label={`Ações da ${goalLabel(goal).toLowerCase()}`}
                      actions={actionsFor(goal)}
                    />
                  )}
                </li>
              ))}
            </ul>
          </ListCard>
        </section>
      ))}
    </div>
  );
}

function GoalsBoard({
  goals,
  actionsFor,
  onOpen,
}: {
  goals: Goal[];
  actionsFor: (goal: Goal) => RowAction[];
  onOpen: (goal: Goal) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-4">
      {SITUATION_ORDER.map((situacao) => {
        const column = goals.filter((goal) => goal.situacao === situacao);
        return (
          <section
            key={situacao}
            aria-labelledby={`coluna-${situacao}`}
            className="flex flex-col gap-3 rounded-xl bg-muted/50 p-3"
          >
            <h3 id={`coluna-${situacao}`} className="px-1 font-semibold">
              {SITUATIONS[situacao]} ({column.length})
            </h3>
            {column.length === 0 ? (
              <p className="px-1 text-sm text-muted-foreground">Nenhuma meta.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {column.map((goal) => (
                  <li
                    key={goal.id}
                    className="flex items-start justify-between gap-2 rounded-lg border bg-background p-3 text-sm"
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <GoalTitle goal={goal} onOpen={onOpen} />
                      <Owner goal={goal} />
                      <span className="text-muted-foreground">
                        <Deadline goal={goal} />
                      </span>
                      <Result goal={goal} />
                      {goal.rascunho && (
                        <Badge variant="outline" className="self-start">
                          Rascunho
                        </Badge>
                      )}
                    </div>
                    {actionsFor(goal).length > 0 && (
                      <RowActionsMenu
                        label={`Ações da ${goalLabel(goal).toLowerCase()}`}
                        actions={actionsFor(goal)}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Result({ goal }: { goal: Goal }) {
  if (!goal.resultado) return null;
  return (
    <span className="text-muted-foreground">
      Resultado em {formatDate(goal.resultado.dataReferencia)}:{' '}
      {resultText(goal.resultado, goal.unidade)}
    </span>
  );
}

function GoalTitle({ goal, onOpen }: { goal: Goal; onOpen: (goal: Goal) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(goal)}
      className="self-start rounded-sm text-left font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {goalNumber(goal)} · {goal.objetivo}
    </button>
  );
}

function bySituation(a: Goal, b: Goal): number {
  return (
    SITUATION_ORDER.indexOf(a.situacao) - SITUATION_ORDER.indexOf(b.situacao) || a.ordem - b.ordem
  );
}

function SignalLine({ signal }: { signal: GoalSignal }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Badge variant={signal.variant}>{signal.label}</Badge>
      {signal.kind !== 'RASCUNHO' && <span className="text-muted-foreground">{signal.phrase}</span>}
    </span>
  );
}

function GoalSummary({
  goal,
  fim,
  signal,
  onOpen,
}: {
  goal: Goal;
  fim?: string;
  signal?: GoalSignal;
  onOpen: (goal: Goal) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <GoalTitle goal={goal} onOpen={onOpen} />
      {signal && <SignalLine signal={signal} />}
      {goal.descricao !== goal.objetivo && <span>{goal.descricao}</span>}
      {goal.requisitos.length > 0 && (
        <span className="text-muted-foreground">
          Exigências atendidas: {goal.requisitos.map(requirementLabel).join(' · ')}
        </span>
      )}
      <Owner goal={goal} />
      <Result goal={goal} />
      <span className="text-muted-foreground">Comprovações ({goal.comprovacoes ?? 0})</span>
      {fim && goal.periodoFim && goal.periodoFim > fim && (
        <span>
          <Badge variant="warning">Fora do período do projeto</Badge>
        </span>
      )}
      {goal.rascunho && (
        <span className="flex flex-col items-start gap-1">
          {!signal && <Badge variant="outline">Rascunho</Badge>}
          <span className="text-muted-foreground">{missingText(goal.camposFaltantes)}</span>
        </span>
      )}
      {/* No celular as colunas da tabela viram pares rótulo e valor dentro do cartão. */}
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t pt-2 md:hidden">
        <dt className="text-muted-foreground">Indicador</dt>
        <dd>{goal.indicador ?? 'Sem indicador'}</dd>
        {measure(goal) && (
          <>
            <dt className="text-muted-foreground">Alvo</dt>
            <dd>{measure(goal)}</dd>
          </>
        )}
        <dt className="text-muted-foreground">Período</dt>
        <dd>
          <Deadline goal={goal} />
        </dd>
      </dl>
    </div>
  );
}

function GoalNodeRows({
  node,
  columns,
  withActions,
  fim,
  signal,
  signalOf,
  actionsFor,
  onOpen,
}: {
  node: GoalNode;
  columns: number;
  withActions: boolean;
  fim?: string;
  signal: GoalSignal;
  signalOf: (goal: Goal) => GoalSignal;
  actionsFor: (goal: Goal) => RowAction[];
  onOpen: (goal: Goal) => void;
}) {
  const row = (goal: Goal, step: boolean) => (
    <TableRow key={goal.id}>
      <TableCell
        className={step ? 'py-3 pr-4 pl-10 whitespace-normal' : 'px-4 py-3 whitespace-normal'}
      >
        <GoalSummary goal={goal} fim={fim} signal={signalOf(goal)} onOpen={onOpen} />
      </TableCell>
      <TableCell className="hidden whitespace-normal md:table-cell">
        <div className="flex flex-col gap-1">
          <span>{goal.indicador ?? '—'}</span>
          {measure(goal) && <span className="text-muted-foreground">{measure(goal)}</span>}
        </div>
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <Deadline goal={goal} />
      </TableCell>
      {withActions && (
        <TableCell className="px-4 text-right">
          {actionsFor(goal).length > 0 && (
            <RowActionsMenu
              label={`Ações da ${goalLabel(goal).toLowerCase()}`}
              actions={actionsFor(goal)}
            />
          )}
        </TableCell>
      )}
    </TableRow>
  );
  if (node.steps.length === 0) return row(node.goal, false);
  const actions = actionsFor(node.goal);
  return (
    <>
      <TableRow className="bg-muted/50 hover:bg-muted/50">
        <TableHead
          scope="rowgroup"
          colSpan={withActions ? columns - 1 : columns}
          className="px-4 py-3 font-normal whitespace-normal"
        >
          <div className="flex flex-col gap-1">
            <GoalTitle goal={node.goal} onOpen={onOpen} />
            <SignalLine signal={signal} />
            <span className="text-muted-foreground">
              {signal.kind === 'RASCUNHO' && `${signal.phrase} · `}
              {node.steps.length === 1 ? '1 etapa' : `${node.steps.length} etapas`}
            </span>
          </div>
        </TableHead>
        {withActions && (
          <TableCell className="px-4 text-right">
            {actions.length > 0 && (
              <RowActionsMenu
                label={`Ações da ${goalLabel(node.goal).toLowerCase()}`}
                actions={actions}
              />
            )}
          </TableCell>
        )}
      </TableRow>
      {node.steps.map((step) => row(step, true))}
    </>
  );
}

const PROJECT_TABS = [
  'visao-geral',
  'metas',
  'atividades',
  'arquivos',
  'relatorios',
  'indicadores',
  'plano',
  'prazos',
] as const;
type ProjectTab = (typeof PROJECT_TABS)[number];

export function ProjectGoalsView({
  instrumentId,
  projectId,
}: {
  instrumentId: string;
  projectId: string;
}) {
  const { session } = useSession();
  const [tab, chooseTab] = useHashTab(PROJECT_TABS);
  const instrument = useInstrument(instrumentId);
  const project = useProject(projectId);
  const requirements = useRequirements(instrumentId);
  const goals = useGoals(projectId);
  const me = useCurrentUser();
  const viewer = me.data ?? null;
  const [storedFilter, chooseFilter] = useStoredChoice<GoalFilter>(
    `cybersetor-metas-filtro-${viewer?.usuarioId ?? ''}`,
    viewer ? filtersFor(viewer) : GOAL_FILTERS,
  );
  const [storedView, chooseView] = useStoredChoice('cybersetor-metas-visao', VIEWS);
  const mobile = useIsMobile();
  const standard = viewer ? defaultFilter(viewer) : 'TODAS';
  const filter = storedFilter ?? standard;
  const manager = session?.perfil === 'PRESIDENCIA_GESTAO';
  const view: GoalView = storedView ?? (manager ? 'EQUIPE' : 'LISTA');
  const board = !mobile && view === 'QUADRO';
  const teams = view === 'EQUIPE';
  const loading = goals.isPending || me.isPending;
  const today = todayInBrasilia();
  const allLeaves = useMemo(() => leaves(goals.data ?? []), [goals.data]);
  const withSteps = allLeaves.length !== (goals.data?.length ?? 0);
  const sorted = useMemo(
    () =>
      loading
        ? undefined
        : allLeaves.filter((goal) => !viewer || matches(goal, filter, viewer)).sort(bySituation),
    [loading, allLeaves, filter, viewer],
  );
  const nodes = useMemo(() => {
    if (!sorted || !goals.data) return undefined;
    const shown = new Set(sorted.map((goal) => goal.id));
    return goalTree(goals.data)
      .map((node) => ({ ...node, steps: node.steps.filter((step) => shown.has(step.id)) }))
      .filter((node) => (node.steps.length > 0 ? true : shown.has(node.goal.id)));
  }, [sorted, goals.data]);
  const pagination = usePagination(nodes);
  const form = useDialogState<{ goal: Goal | null; parent?: Goal }>();
  const pasting = useDialogState<{ goal: Goal }>();
  const situation = useDialogState<{ goal: Goal }>();
  const result = useDialogState<{ goal: Goal }>();
  const forwarding = useDialogState<{ goal: Goal }>();
  const opener = useRef<Element | null>(null);
  const moved = useRef<Goal | null>(null);
  const activeFilter = useRef<HTMLButtonElement>(null);
  const [openGoalId, setOpenGoalId] = useState<string | null>(null);
  const openedGoal = goals.data?.find((goal) => goal.id === openGoalId) ?? null;
  const active = instrument.data?.ativo === true;
  const perfil = session?.perfil as Perfil | undefined;
  const folders = visibleFolders(perfil);
  const sendable = active ? sendableFolders(perfil) : [];
  const canRemoveFile = (pasta: Pasta) => sendable.includes(pasta);
  const upload = useDialogState<UploadDefaults>();
  const removing = useDialogState<ProjectFile>();
  const evidence = useDialogState<{ goal: Goal }>();
  const evidenceFolder: Pasta | undefined = sendable.includes('EXECUCAO_TECNICA')
    ? 'EXECUCAO_TECNICA'
    : sendable[0];
  const canEdit = manager && active && requirements.data !== undefined;
  const canChange = (goal: Goal) =>
    active && (manager || (!!me.data && me.data.usuarioId === goal.responsavel?.id));
  const canForward = (goal: Goal) =>
    active && (manager || (!!goal.setor && goal.setor.id === me.data?.setor?.id));
  const hasSteps = (goal: Goal) => !!goals.data?.some((item) => item.metaPaiId === goal.id);
  const stepCount = (goal: Goal) =>
    goals.data?.filter((item) => item.metaPaiId === goal.id).length ?? 0;
  const canAddSteps = (goal: Goal) => canEdit && !goal.metaPaiId && !goal.resultado;
  const stepActions = (goal: Goal): RowAction[] =>
    canAddSteps(goal)
      ? [
          { label: 'Nova etapa', onSelect: () => form.show({ goal: null, parent: goal }) },
          { label: 'Colar etapas', onSelect: () => pasting.show({ goal }) },
        ]
      : [];
  // Pelo menu da linha, o foco está no item escolhido, que some quando o menu fecha; quem abriu foi
  // o botão de ações da linha.
  const openerOf = (goal: Goal) =>
    document.activeElement?.closest('[role="menu"]')
      ? document.querySelector(`button[aria-label="Ações da ${goalLabel(goal).toLowerCase()}"]`)
      : document.activeElement;
  // Encaminhada em Por equipe, ou com outra situação no Quadro, a meta muda de grupo ou de coluna
  // e o botão que abriu o menu deixa de existir. O diálogo devolve o foco sem rolar a página, e o
  // lugar novo pode estar fora da tela, acima ou abaixo; no centro, o cabeçalho fixo não o cobre.
  // Fora do filtro ligado, a meta some da lista e o foco vai para o filtro.
  const focusMovedGoal = () => {
    const goal = moved.current;
    moved.current = null;
    if (!goal || opener.current?.isConnected) return true;
    const target =
      document.querySelector<HTMLElement>(
        `button[aria-label="Ações da ${goalLabel(goal).toLowerCase()}"]`,
      ) ?? activeFilter.current;
    target?.scrollIntoView({ block: 'center' });
    return target ?? true;
  };
  const actionsFor = (goal: Goal): RowAction[] =>
    hasSteps(goal)
      ? [
          ...(canEdit ? [{ label: 'Editar meta', onSelect: () => form.show({ goal }) }] : []),
          ...stepActions(goal),
        ]
      : leafActions(goal);
  const leafActions = (goal: Goal): RowAction[] => [
    ...(canEdit
      ? [
          {
            label: `Editar ${goal.metaPaiId ? 'etapa' : 'meta'}`,
            onSelect: () => form.show({ goal }),
          },
        ]
      : []),
    ...(canForward(goal)
      ? [
          {
            label: 'Encaminhar para equipe',
            onSelect: () => {
              opener.current = openerOf(goal);
              forwarding.show({ goal });
            },
          },
        ]
      : []),
    ...(canChange(goal)
      ? [
          {
            label: 'Mudar situação',
            onSelect: () => {
              opener.current = openerOf(goal);
              situation.show({ goal });
            },
          },
        ]
      : []),
    ...(canChange(goal) && !goal.rascunho
      ? [{ label: 'Registrar resultado', onSelect: () => result.show({ goal }) }]
      : []),
    ...(evidenceFolder
      ? [
          {
            label: 'Anexar comprovação',
            onSelect: () => upload.show({ pasta: evidenceFolder, metaId: goal.id }),
          },
        ]
      : []),
    ...(folders.length > 0
      ? [{ label: 'Ver comprovações', onSelect: () => evidence.show({ goal }) }]
      : []),
    ...stepActions(goal),
  ];
  const withActions =
    canEdit || folders.length > 0 || !!sorted?.some((goal) => canChange(goal) || canForward(goal));

  const openDetail = (goal: Goal) => setOpenGoalId(goal.id);
  // Pendência escolhida na aba Prazos: a gestão abre a meta para editar; os demais voltam às metas.
  const openGoal = (metaId: string) => {
    const goal = goals.data?.find((item) => item.id === metaId);
    chooseTab('metas');
    if (goal && canEdit) form.show({ goal });
  };
  const columns = withActions ? 4 : 3;
  const readsReports = !!session && REPORT_READERS.includes(session.perfil as Perfil);
  const activities = useActivities(projectId);
  const signalOf = (goal: Goal) => leafSignal(goal, activities.data, today);
  const noun = withSteps ? 'metas e etapas' : allLeaves.length === 1 ? 'meta' : 'metas';
  const reports = useReports(projectId, readsReports);

  const parts = useProjects(instrumentId);
  const singlePart = parts.data?.length === 1;
  const projectName = singlePart
    ? instrument.data
      ? instrumentName(instrument.data, project.data?.titulo)
      : project.data?.titulo
    : project.data?.titulo;
  const partsHref = singlePart
    ? `${paths.dashboard.instrument(instrumentId)}?${PARTS_PARAM}`
    : paths.dashboard.instrument(instrumentId);

  useBreadcrumbs([
    { label: 'Início', href: paths.dashboard.root },
    { label: 'Projetos', href: paths.dashboard.instruments },
    ...(singlePart || !instrument.data
      ? []
      : [{ label: instrumentName(instrument.data), href: partsHref }]),
    { label: projectName ?? 'Projeto' },
  ]);

  const back = (
    <Link
      href={singlePart ? paths.dashboard.instruments : partsHref}
      className="flex min-h-12 items-center gap-2 self-start rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
    >
      <ArrowLeftIcon className="size-4 shrink-0" />
      {singlePart ? 'Projetos' : instrument.data ? instrumentName(instrument.data) : 'Projeto'}
    </Link>
  );

  const misplaced = project.data && project.data.instrumentoId !== instrumentId;
  if ((project.error && !project.data) || misplaced) {
    return (
      <>
        {back}
        <ListError message={misplaced ? 'Projeto não encontrado.' : loadFailure(project.error)} />
      </>
    );
  }

  const createButton = canEdit && (
    <Button onClick={() => form.show({ goal: null })}>
      <PlusIcon data-icon="inline-start" />
      Nova meta
    </Button>
  );

  return (
    <>
      {project.data ? (
        <div className="flex flex-col gap-3">
          <PageHeader
            title={projectName ?? project.data.titulo}
            action={tab === 'metas' ? createButton : undefined}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm text-muted-foreground">
              {singlePart && instrument.data?.codigo ? instrument.data.codigo : project.data.codigo}
            </span>
            {instrument.data && <InstrumentSituationBadge instrument={instrument.data} />}
            <Link
              href={partsHref}
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {singlePart ? 'Exigências e partes do projeto' : 'Todas as partes'}
            </Link>
          </div>
          <ProjectSummary project={project.data} />
        </div>
      ) : (
        <div className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-8 w-full max-w-md" />
          <Skeleton className="h-4 w-full max-w-xs" />
        </div>
      )}

      {instrument.data && !instrument.data.ativo && (
        <p className="text-muted-foreground">Projeto inativo: não recebe nem altera metas.</p>
      )}
      {manager && (instrument.error || requirements.error) && (
        <p role="alert" className="text-destructive">
          Não foi possível carregar o projeto e as exigências dele; o cadastro e a edição de metas
          ficam indisponíveis. Recarregue a página.
        </p>
      )}

      <Tabs value={tab} onValueChange={(next: ProjectTab) => chooseTab(next)}>
        <TabsList aria-label="Seções do projeto">
          <TabsTab value="visao-geral">Visão geral</TabsTab>
          <TabsTab value="metas">
            Metas
            <TabsCount value={goals.data?.length} label="metas" />
          </TabsTab>
          <TabsTab value="atividades">
            Atividades
            <TabsCount value={activities.data?.length} label="atividades" />
          </TabsTab>
          {folders.length > 0 && <TabsTab value="arquivos">Arquivos</TabsTab>}
          <TabsTab value="relatorios">
            Relatórios
            <TabsCount
              value={readsReports ? reports.data?.length : undefined}
              label="relatórios emitidos"
            />
          </TabsTab>
          {readsReports && <TabsTab value="indicadores">Indicadores</TabsTab>}
          <TabsTab value="plano">Plano de trabalho</TabsTab>
          <TabsTab value="prazos">Prazos</TabsTab>
        </TabsList>

        <TabsPanel value="visao-geral">
          <ProjectOverview
            projectId={projectId}
            instrument={instrument.data}
            goals={goals.data}
            activities={activities.data}
            onOpenTab={chooseTab}
            onOpenGoal={(metaId) => {
              chooseTab('metas');
              setOpenGoalId(metaId);
            }}
          />
        </TabsPanel>

        <TabsPanel value="metas">
          {/* A folga no fim deixa rolar a última meta para cima do aviso flutuante. */}
          <DetailLayout
            className="pb-24"
            panel={
              openedGoal && (
                <DetailPanel
                  open
                  label={goalLabel(openedGoal)}
                  title={openedGoal.objetivo}
                  onClose={() => setOpenGoalId(null)}
                >
                  <GoalDetail
                    projectId={projectId}
                    goal={openedGoal}
                    goals={goals.data}
                    onOpenGoal={setOpenGoalId}
                    activities={activities.data}
                    readsFiles={folders.length > 0}
                    actions={actionsFor(openedGoal)}
                    canRemoveFile={canRemoveFile}
                    onRemoveFile={removing.show}
                  />
                </DetailPanel>
              )
            }
          >
            <h2 className="text-lg font-semibold">Metas</h2>
            {viewer && !!goals.data?.length && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div role="group" aria-label="Filtro das metas" className="flex flex-wrap gap-2">
                  {filtersFor(viewer).map((option) => (
                    <Button
                      key={option}
                      ref={option === filter ? activeFilter : undefined}
                      variant={option === filter ? 'default' : 'outline'}
                      aria-pressed={option === filter}
                      onClick={() => chooseFilter(option === standard ? null : option)}
                    >
                      {FILTER_LABELS[option]}
                    </Button>
                  ))}
                </div>
                <div role="group" aria-label="Visão das metas" className="flex gap-2">
                  {VIEWS.filter((option) => !mobile || option !== 'QUADRO').map((option) => {
                    const current = board ? 'QUADRO' : teams ? 'EQUIPE' : 'LISTA';
                    return (
                      <Button
                        key={option}
                        variant={option === current ? 'secondary' : 'ghost'}
                        aria-pressed={option === current}
                        onClick={() =>
                          chooseView(option === (manager ? 'EQUIPE' : 'LISTA') ? null : option)
                        }
                      >
                        {VIEW_LABEL[option]}
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}
            {viewer && sorted && !!goals.data?.length && (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                Exibindo {sorted.length} de {allLeaves.length} {noun}
              </p>
            )}
            {goals.error && !goals.data ? (
              <ListError message="Não foi possível carregar as metas. Tente de novo." />
            ) : goals.data?.length === 0 ? (
              <ListEmpty
                icon={TargetIcon}
                title="Nenhuma meta neste projeto"
                description="Cadastre cada meta do plano de trabalho com o indicador, o período e os meios de aferição."
                action={createButton || undefined}
              />
            ) : sorted?.length === 0 ? (
              <ListEmpty
                icon={ListFilterIcon}
                title="Nenhuma meta neste filtro"
                description={`O filtro "${FILTER_LABELS[filter]}" não tem metas neste projeto.`}
                action={
                  <Button
                    variant="outline"
                    onClick={() => chooseFilter(standard === 'TODAS' ? null : 'TODAS')}
                  >
                    Ver todas as metas
                  </Button>
                }
              />
            ) : board && sorted ? (
              <GoalsBoard goals={sorted} actionsFor={actionsFor} onOpen={openDetail} />
            ) : teams && sorted ? (
              <GoalsByTeam
                goals={sorted}
                fim={project.data?.fim}
                actionsFor={actionsFor}
                onOpen={openDetail}
              />
            ) : (
              <ListCard>
                <Table aria-busy={loading}>
                  <TableCaption className="sr-only">
                    Metas do projeto {project.data?.codigo ?? ''}.
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col" className="px-4">
                        Meta
                      </TableHead>
                      <TableHead scope="col" className="hidden md:table-cell">
                        Indicador
                      </TableHead>
                      <TableHead scope="col" className="hidden md:table-cell">
                        Período e prazo
                      </TableHead>
                      {withActions && (
                        <TableHead scope="col" className="w-16 px-4">
                          <span className="sr-only">Ações</span>
                        </TableHead>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableSkeleton columns={columns} />
                    ) : (
                      pagination.pageRows.map((node) => (
                        <GoalNodeRows
                          key={node.goal.id}
                          node={node}
                          columns={columns}
                          withActions={withActions}
                          fim={project.data?.fim}
                          signal={nodeSignal(node, activities.data, today)}
                          signalOf={signalOf}
                          actionsFor={actionsFor}
                          onOpen={openDetail}
                        />
                      ))
                    )}
                  </TableBody>
                </Table>
                <ListPagination pagination={pagination} label="Paginação das metas" />
              </ListCard>
            )}
          </DetailLayout>
        </TabsPanel>

        <TabsPanel value="prazos">
          <ProjectDeadlinesSection
            projectId={projectId}
            createGoal={createButton || undefined}
            onSelectGoal={openGoal}
          />
        </TabsPanel>

        <TabsPanel value="plano">
          {project.data && (
            <ProjectPlanSection
              projectId={projectId}
              goals={goals.data ?? []}
              canRegister={canEdit}
              instrument={instrument.data}
              readsManagementFiles={folders.includes('DOCUMENTOS_GESTAO')}
              actions={{
                onEditGoal: (goal) => form.show({ goal }),
                onNewGoal: () => form.show({ goal: null }),
                onNewStep: (goal) => form.show({ goal: null, parent: goal }),
                onPasteSteps: (goal) => pasting.show({ goal }),
                onAttachPlan: sendable.includes('DOCUMENTOS_GESTAO')
                  ? () => upload.show({ pasta: 'DOCUMENTOS_GESTAO' })
                  : undefined,
              }}
            />
          )}
        </TabsPanel>

        <TabsPanel value="atividades">
          {instrument.data && project.data && (
            <ProjectActivitiesSection
              instrument={instrument.data}
              project={project.data}
              goals={goals.data ?? []}
            />
          )}
        </TabsPanel>

        <TabsPanel value="relatorios">
          {project.data && (
            <ProjectReportWizard
              projectId={projectId}
              projectStart={project.data.inicio}
              projectEnd={project.data.fim}
              instrumentActive={instrument.data?.ativo === true}
            />
          )}

          {project.data && session && REPORT_READERS.includes(session.perfil as Perfil) && (
            <ProjectReportsSection
              projectId={projectId}
              instrumentActive={instrument.data?.ativo === true}
              defaultFrom={project.data.inicio}
              defaultTo={project.data.fim}
            />
          )}
        </TabsPanel>

        {readsReports && (
          <TabsPanel value="indicadores">
            <ProjectIndicatorsSection projectId={projectId} />
          </TabsPanel>
        )}

        {folders.length > 0 && (
          // A folga no fim deixa rolar o último arquivo para cima do aviso de removido.
          <TabsPanel value="arquivos" className="mb-24">
            <ProjectFilesSection
              projectId={projectId}
              folders={folders}
              goals={goals.data ?? []}
              canSend={sendable.length > 0}
              canRemove={canRemoveFile}
              onSend={() =>
                upload.show({
                  pasta: sendable.includes('EXECUCAO_TECNICA') ? 'EXECUCAO_TECNICA' : sendable[0],
                })
              }
              onRemove={removing.show}
            />
          </TabsPanel>
        )}
      </Tabs>

      <FileUploadDialog
        open={upload.open}
        projectId={projectId}
        folders={sendable}
        goals={goals.data ?? []}
        activities={activities.data ?? []}
        defaults={upload.value}
        onClose={upload.close}
        onSent={(file) => toast.add({ type: 'success', title: `${file.nomeArquivo} enviado` })}
      />
      <FileRemovalDialog
        open={removing.open}
        projectId={projectId}
        file={removing.value}
        onClose={removing.close}
        onRemoved={(file) => toast.add({ type: 'success', title: `${file.nomeArquivo} removido` })}
      />
      <GoalEvidenceDialog
        open={evidence.open}
        projectId={projectId}
        goal={evidence.value?.goal ?? null}
        goals={goals.data ?? []}
        canRemove={canRemoveFile}
        onRemove={removing.show}
        onClose={evidence.close}
      />

      {requirements.data && project.data && (
        <GoalFormDialog
          open={form.open}
          projectId={projectId}
          execution={project.data}
          requirements={requirements.data}
          goal={form.value?.goal ?? null}
          parent={form.value?.parent ?? null}
          onClose={form.close}
          onSaved={(goal) => toast.add({ type: 'success', title: `${goalLabel(goal)} salva` })}
        />
      )}
      <GoalStepsDialog
        open={pasting.open}
        projectId={projectId}
        goal={pasting.value?.goal ?? null}
        stepCount={pasting.value ? stepCount(pasting.value.goal) : 0}
        onClose={pasting.close}
        onAdded={(steps) =>
          toast.add({
            type: 'success',
            title: steps.length === 1 ? '1 etapa criada' : `${steps.length} etapas criadas`,
          })
        }
      />
      <GoalSituationDialog
        open={situation.open}
        projectId={projectId}
        goal={situation.value?.goal ?? null}
        onClose={situation.close}
        onChanged={(goal) => {
          moved.current = goal;
          toast.add({
            type: 'success',
            title: `${goalLabel(goal)}: ${SITUATIONS[goal.situacao].toLowerCase()}`,
          });
        }}
        finalFocus={focusMovedGoal}
        onConflict={(goal) =>
          toast.add({
            type: 'error',
            title: `Outra pessoa alterou a ${goalLabel(goal).toLowerCase()}`,
            description: 'A lista foi atualizada. Confira a situação e tente de novo.',
          })
        }
      />
      <GoalForwardDialog
        open={forwarding.open}
        projectId={projectId}
        goal={forwarding.value?.goal ?? null}
        onClose={forwarding.close}
        onForwarded={(goal) => {
          moved.current = goal;
          toast.add({
            type: 'success',
            title: `${goalLabel(goal)} encaminhada${goal.setor ? ` para ${goal.setor.nome}` : ''}`,
          });
        }}
        finalFocus={focusMovedGoal}
        onConflict={(goal) =>
          toast.add({
            type: 'error',
            title: `Outra pessoa alterou a ${goalLabel(goal).toLowerCase()}`,
            description: 'A lista foi atualizada. Confira a equipe e tente de novo.',
          })
        }
      />
      <GoalResultDialog
        open={result.open}
        projectId={projectId}
        goal={result.value?.goal ?? null}
        onClose={result.close}
        onRecorded={(goal) =>
          toast.add({
            type: 'success',
            title: `Resultado da ${goalLabel(goal).toLowerCase()} registrado`,
          })
        }
      />
    </>
  );
}
