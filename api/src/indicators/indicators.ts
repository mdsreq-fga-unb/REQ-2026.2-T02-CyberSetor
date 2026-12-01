import { Perfil, SituacaoMeta } from '../generated/prisma/enums.js';

export const INDICATORS = [
  'PARTICIPACAO_POR_ATIVIDADE',
  'PARTICIPACAO_POR_MODALIDADE',
  'METAS_POR_SITUACAO',
  'COMPROVACOES_POR_META',
  'INSCRICOES_ABERTAS',
] as const;

export type Indicator = (typeof INDICATORS)[number];

/** Escolha com que cada perfil começa; perfil sem indicadores do projeto fica sem escolha. */
const DEFAULTS: Partial<Record<Perfil, readonly Indicator[]>> = {
  [Perfil.PRESIDENCIA_GESTAO]: ['PARTICIPACAO_POR_MODALIDADE', 'METAS_POR_SITUACAO'],
  [Perfil.NUCLEO_PEDAGOGICO]: ['PARTICIPACAO_POR_MODALIDADE', 'METAS_POR_SITUACAO'],
  [Perfil.ADMINISTRATIVO_FINANCEIRO]: ['METAS_POR_SITUACAO', 'COMPROVACOES_POR_META'],
};

export function availableIndicators(perfil: Perfil): Indicator[] {
  return DEFAULTS[perfil] ? [...INDICATORS] : [];
}

export function defaultIndicators(perfil: Perfil): Indicator[] {
  return [...(DEFAULTS[perfil] ?? [])];
}

export interface RealizedActivity {
  modalidadeId: string;
  modalidade: string;
  /** Presentes na chamada: o participante da inscrição, ou null para quem veio sem inscrição. */
  presentes: (string | null)[];
  chamadaFeita: boolean;
  /** Participantes das inscrições confirmadas. */
  confirmados: string[];
}

export interface ModalityParticipation {
  modalidadeId: string;
  nome: string;
  atividades: number;
  pessoas: number;
}

/**
 * Pessoas distintas presentes na chamada, mais as confirmadas nas atividades sem chamada; quem veio
 * sem inscrição conta a cada marcação, porque não há como saber se é a mesma pessoa.
 */
export function participationByModality(
  activities: readonly RealizedActivity[],
): ModalityParticipation[] {
  const groups = new Map<
    string,
    { nome: string; atividades: number; pessoas: Set<string>; avulsos: number }
  >();
  for (const activity of activities) {
    const group = groups.get(activity.modalidadeId) ?? {
      nome: activity.modalidade,
      atividades: 0,
      pessoas: new Set<string>(),
      avulsos: 0,
    };
    group.atividades += 1;
    const people = activity.chamadaFeita ? activity.presentes : activity.confirmados;
    for (const person of people) {
      if (person === null) group.avulsos += 1;
      else group.pessoas.add(person);
    }
    groups.set(activity.modalidadeId, group);
  }
  return [...groups.entries()]
    .map(([modalidadeId, group]) => ({
      modalidadeId,
      nome: group.nome,
      atividades: group.atividades,
      pessoas: group.pessoas.size + group.avulsos,
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

export type GoalsBySituation = Record<SituacaoMeta, number> & { rascunho: number };

export function goalsBySituation(
  leaves: readonly { situacao: SituacaoMeta; rascunho: boolean }[],
): GoalsBySituation {
  const counts: GoalsBySituation = {
    rascunho: 0,
    [SituacaoMeta.PENDENTE]: 0,
    [SituacaoMeta.EM_ANDAMENTO]: 0,
    [SituacaoMeta.CONCLUIDA]: 0,
  };
  for (const leaf of leaves) {
    if (leaf.rascunho) counts.rascunho += 1;
    else counts[leaf.situacao] += 1;
  }
  return counts;
}
