import { todayInBrasilia } from '../goals/goal-deadline.js';

/** Folga para o relógio do aparelho adiantado em relação ao servidor. */
export const CLOCK_SKEW_MS = 5 * 60 * 1000;

export type MarkTiming = 'ON_TIME' | 'LATE' | 'BEFORE_ACTIVITY' | 'IN_FUTURE';

/**
 * Situa a marcação pelo dia em Brasília: no dia da atividade vale como chamada; em dia posterior é
 * lançamento extemporâneo (RF19). Antes do dia, ou à frente do relógio do servidor, é recusada.
 */
export function markTiming(atividadeData: string, marcadoEm: Date, now: Date): MarkTiming {
  if (marcadoEm.getTime() > now.getTime() + CLOCK_SKEW_MS) return 'IN_FUTURE';
  const dia = todayInBrasilia(marcadoEm);
  if (dia < atividadeData) return 'BEFORE_ACTIVITY';
  return dia === atividadeData ? 'ON_TIME' : 'LATE';
}

export interface StoredMark {
  id: string;
  inscricaoId: string | null;
  nomeAvulso: string | null;
  marcadoEm: Date;
}

export interface IncomingMark {
  id: string;
  inscricaoId: string | null;
  nomeAvulso: string | null;
  marcadoEm: Date;
}

export type MarkPlan<T extends IncomingMark> =
  | { kind: 'create'; mark: T }
  | { kind: 'update'; id: string; mark: T }
  | { kind: 'ignore'; mark: T }
  | { kind: 'conflict'; mark: T };

/**
 * Decide o destino de cada marcação do lote, na ordem de `marcadoEm`: o mesmo `id` não duplica; a
 * mesma inscrição fica com um registro só, e vale a marcação mais recente. Um `id` já usado para
 * outra pessoa é conflito.
 */
export function planMarks<T extends IncomingMark>(
  stored: readonly StoredMark[],
  incoming: readonly T[],
): MarkPlan<T>[] {
  const byId = new Map(stored.map((mark) => [mark.id, { ...mark }]));
  const byRegistration = new Map(
    stored
      .filter((mark) => mark.inscricaoId)
      .map((mark) => [mark.inscricaoId!, byId.get(mark.id)!]),
  );
  const ordered = [...incoming].sort((a, b) => a.marcadoEm.getTime() - b.marcadoEm.getTime());

  return ordered.map((mark): MarkPlan<T> => {
    const sameId = byId.get(mark.id);
    if (
      sameId &&
      (sameId.inscricaoId !== mark.inscricaoId || sameId.nomeAvulso !== mark.nomeAvulso)
    ) {
      return { kind: 'conflict', mark };
    }
    const target = sameId ?? (mark.inscricaoId ? byRegistration.get(mark.inscricaoId) : undefined);
    if (!target) {
      const created = { ...mark };
      byId.set(mark.id, created);
      if (mark.inscricaoId) byRegistration.set(mark.inscricaoId, created);
      return { kind: 'create', mark };
    }
    if (mark.marcadoEm.getTime() <= target.marcadoEm.getTime()) return { kind: 'ignore', mark };
    target.marcadoEm = mark.marcadoEm;
    return { kind: 'update', id: target.id, mark };
  });
}
