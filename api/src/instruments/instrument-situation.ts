import type { SituacaoInstrumento } from '../generated/prisma/enums.js';

export interface SituationState {
  situacao: SituacaoInstrumento;
  situacaoObservacao: string | null;
  situacaoPrevisao: string | null;
}

export interface SituationInput {
  situacao: SituacaoInstrumento;
  observacao?: string | null;
  previsao?: string | null;
}

const SITUATION_FIELDS = ['situacao', 'situacaoObservacao', 'situacaoPrevisao'] as const;

export type SituationField = (typeof SITUATION_FIELDS)[number];

export function blankToNull(value: string | null | undefined): string | null {
  return value ? value : null;
}

/** Campo ausente mantém o valor atual; nulo limpa. */
export function situationChange(
  current: SituationState,
  input: SituationInput,
): { next: SituationState; changed: SituationField[] } {
  const next: SituationState = {
    situacao: input.situacao,
    situacaoObservacao:
      input.observacao === undefined ? current.situacaoObservacao : blankToNull(input.observacao),
    situacaoPrevisao:
      input.previsao === undefined ? current.situacaoPrevisao : blankToNull(input.previsao),
  };
  return { next, changed: SITUATION_FIELDS.filter((field) => next[field] !== current[field]) };
}
