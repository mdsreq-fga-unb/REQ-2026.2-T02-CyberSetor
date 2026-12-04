import type { Activity } from '@/types/atividades';
import type { Goal } from '@/types/metas';
import { goalSignal, type GoalSignal, type GoalSignalKind } from './goal-signal';

export interface GoalNode {
  goal: Goal;
  steps: Goal[];
}

type Numbered = Pick<Goal, 'ordem' | 'numero' | 'metaPaiId'>;

export function goalNumber(goal: Numbered): string {
  return goal.numero ?? String(goal.ordem);
}

export function isStep(goal: Pick<Goal, 'metaPaiId'>): boolean {
  return Boolean(goal.metaPaiId);
}

/** Os painéis não mandam a meta mãe: ali a etapa se reconhece pelo ponto no número. */
export function goalKind(goal: Numbered): 'Meta' | 'Etapa' {
  return isStep(goal) || goalNumber(goal).includes('.') ? 'Etapa' : 'Meta';
}

/** "Meta 1" ou "Etapa 1.2". */
export function goalLabel(goal: Numbered): string {
  return `${goalKind(goal)} ${goalNumber(goal)}`;
}

/** Metas na ordem, cada uma com as etapas dela; etapa cuja meta não veio fica como meta solta. */
export function goalTree(goals: readonly Goal[]): GoalNode[] {
  const ids = new Set(goals.map((goal) => goal.id));
  const steps = new Map<string, Goal[]>();
  for (const goal of goals) {
    if (goal.metaPaiId && ids.has(goal.metaPaiId)) {
      steps.set(goal.metaPaiId, [...(steps.get(goal.metaPaiId) ?? []), goal]);
    }
  }
  return goals
    .filter((goal) => !goal.metaPaiId || !ids.has(goal.metaPaiId))
    .sort((a, b) => a.ordem - b.ordem)
    .map((goal) => ({
      goal,
      steps: (steps.get(goal.id) ?? []).sort((a, b) => a.ordem - b.ordem),
    }));
}

/** Onde ficam resultado, meios e comprovações: a etapa, ou a meta sem etapas. */
export function leaves(goals: readonly Goal[]): Goal[] {
  return goalTree(goals).flatMap((node) => (node.steps.length > 0 ? node.steps : [node.goal]));
}

export function stepsOf(goal: Goal, goals: readonly Goal[]): Goal[] {
  return goals.filter((item) => item.metaPaiId === goal.id).sort((a, b) => a.ordem - b.ordem);
}

export function parentOf(goal: Goal, goals: readonly Goal[]): Goal | null {
  return goal.metaPaiId ? (goals.find((item) => item.id === goal.metaPaiId) ?? null) : null;
}

/**
 * Falta de comprovação vista da lista, sem os arquivos: só quando a folha não tem nenhuma
 * comprovação e já houve atividade ligada a ela.
 */
export function evidentlyMissing(goal: Goal, activities: Activity[] | undefined, today: string) {
  if (!activities || goal.comprovacoes > 0) return false;
  return activities.some(
    (activity) => activity.data < today && activity.metas.some((meta) => meta.id === goal.id),
  );
}

export function leafSignal(goal: Goal, activities: Activity[] | undefined, today: string) {
  return goalSignal(goal, today, evidentlyMissing(goal, activities, today));
}

const WORST_FIRST: GoalSignalKind[] = ['ATRASADA', 'ATENCAO', 'RASCUNHO', 'NO_PRAZO', 'CONCLUIDA'];

const PARENT: Record<GoalSignalKind, Pick<GoalSignal, 'label' | 'variant'>> = {
  ATRASADA: { label: 'Atrasada', variant: 'destructive' },
  ATENCAO: { label: 'Atenção', variant: 'warning' },
  RASCUNHO: { label: 'Rascunho', variant: 'outline' },
  NO_PRAZO: { label: 'No prazo', variant: 'secondary' },
  CONCLUIDA: { label: 'Concluída', variant: 'success' },
};

function steps(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? `etapa ${one}` : `etapas ${many}`}`;
}

/** Sinal da meta com etapas: o pior entre as etapas, e "Concluída" só quando todas estão. */
export function parentSignal(stepSignals: GoalSignal[]): GoalSignal {
  const kind = WORST_FIRST.find((item) => stepSignals.some((signal) => signal.kind === item));
  const total = stepSignals.length;
  const count = stepSignals.filter((signal) => signal.kind === kind).length;
  const done = stepSignals.filter((signal) => signal.kind === 'CONCLUIDA').length;
  switch (kind) {
    case 'ATRASADA':
      return { kind, ...PARENT[kind], phrase: steps(count, 'atrasada', 'atrasadas') };
    case 'ATENCAO':
      return { kind, ...PARENT[kind], phrase: steps(count, 'pede atenção', 'pedem atenção') };
    case 'RASCUNHO':
      return { kind, ...PARENT[kind], phrase: steps(count, 'em rascunho', 'em rascunho') };
    case 'CONCLUIDA':
      return {
        kind,
        ...PARENT[kind],
        phrase: total === 1 ? 'a etapa está concluída' : `as ${total} etapas estão concluídas`,
      };
    default:
      return {
        kind: 'NO_PRAZO',
        ...PARENT.NO_PRAZO,
        phrase: `${done} de ${total} ${total === 1 ? 'etapa concluída' : 'etapas concluídas'}`,
      };
  }
}

export function nodeSignal(
  node: GoalNode,
  activities: Activity[] | undefined,
  today: string,
): GoalSignal {
  if (node.steps.length === 0) return leafSignal(node.goal, activities, today);
  return parentSignal(node.steps.map((step) => leafSignal(step, activities, today)));
}

/** Linhas coladas do quadro de etapas, sem o número que a API também tira. */
export function pastedSteps(text: string): string[] {
  const prefix =
    /^(?:etapa\s*\d+(?:\.\d+)*\s*[-–—:).]?|\d+(?:\.\d+)*\s*[-–—:)]|\d+(?:\.\d+)*\.(?=\s))\s*/i;
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(prefix, '').trim())
    .filter(Boolean);
}

export function isConcludedSignal(signal: GoalSignal): boolean {
  return signal.kind === 'CONCLUIDA';
}
