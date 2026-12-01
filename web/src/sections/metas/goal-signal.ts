import { formatDate } from '@/lib/br';
import type { Activity } from '@/types/atividades';
import type { ProjectFile } from '@/types/arquivos';
import type { Goal } from '@/types/metas';
import { COMPLETION_LABELS } from './format';

export type GoalSignalKind = 'RASCUNHO' | 'CONCLUIDA' | 'ATRASADA' | 'ATENCAO' | 'NO_PRAZO';

export interface GoalSignal {
  kind: GoalSignalKind;
  label: string;
  phrase: string;
  variant: 'outline' | 'success' | 'destructive' | 'warning' | 'secondary';
}

const WARNING_DAYS = 30;

const KIND: Record<GoalSignalKind, Pick<GoalSignal, 'label' | 'variant'>> = {
  RASCUNHO: { label: 'Rascunho', variant: 'outline' },
  CONCLUIDA: { label: 'Concluída', variant: 'success' },
  ATRASADA: { label: 'Atrasada', variant: 'destructive' },
  ATENCAO: { label: 'Atenção', variant: 'warning' },
  NO_PRAZO: { label: 'No prazo', variant: 'secondary' },
};

function signal(kind: GoalSignalKind, phrase: string): GoalSignal {
  return { kind, phrase, ...KIND[kind] };
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function joinWords(words: string[]): string {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} e ${words[words.length - 1]}`;
}

export function isConcluded(goal: Goal): boolean {
  return goal.situacao === 'CONCLUIDA' || goal.resultado?.alcance === 'CUMPRIDA';
}

/** Meios de aferição escritos num só campo, um por linha ou separados por ponto e vírgula. */
export function measurementMeans(formaComprovacao: string | null): string[] {
  if (!formaComprovacao) return [];
  return formaComprovacao
    .split(/[\n;]/)
    .map((item) => item.trim().replace(/[.]$/, ''))
    .filter(Boolean);
}

export function linkedActivities(goal: Goal, activities: Activity[]): Activity[] {
  return activities
    .filter((activity) => activity.metas.some((meta) => meta.id === goal.id))
    .sort(
      (a, b) =>
        b.data.localeCompare(a.data) || (b.horaInicio ?? '').localeCompare(a.horaInicio ?? ''),
    );
}

/**
 * Atividade já realizada mais recente da meta sem nenhuma comprovação com data de referência
 * igual ou posterior à dela. Meta concluída ou em rascunho não tem falta.
 */
export function missingEvidence(
  goal: Goal,
  activities: Activity[],
  files: ProjectFile[],
  today: string,
): Activity | null {
  if (goal.rascunho || isConcluded(goal)) return null;
  const latest = linkedActivities(goal, activities).find((activity) => activity.data < today);
  if (!latest) return null;
  return files.some((file) => file.dataReferencia >= latest.data) ? null : latest;
}

export function goalSignal(goal: Goal, today: string, missing: boolean): GoalSignal {
  if (goal.rascunho) {
    return signal(
      'RASCUNHO',
      `falta ${joinWords(goal.camposFaltantes.map((field) => COMPLETION_LABELS[field]))}`,
    );
  }
  if (isConcluded(goal)) {
    return signal(
      'CONCLUIDA',
      goal.resultado
        ? `concluída em ${formatDate(goal.resultado.dataReferencia).slice(0, 5)}`
        : 'concluída',
    );
  }
  const deadline = goal.periodoFim;
  if (deadline && deadline < today) {
    return signal('ATRASADA', `o prazo venceu em ${formatDate(deadline)}`);
  }
  if (deadline) {
    const days = daysBetween(today, deadline);
    if (days <= WARNING_DAYS) {
      const when =
        days === 0 ? 'vence hoje' : days === 1 ? 'vence amanhã' : `vence em ${days} dias`;
      return signal('ATENCAO', missing ? `${when} e falta comprovação` : when);
    }
  }
  if (missing) return signal('ATENCAO', 'falta comprovação de atividade já realizada');
  return signal('NO_PRAZO', deadline ? `prazo em ${formatDate(deadline)}` : 'sem prazo definido');
}
