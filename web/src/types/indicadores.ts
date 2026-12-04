export const INDICADORES = [
  'PARTICIPACAO_POR_ATIVIDADE',
  'PARTICIPACAO_POR_MODALIDADE',
  'METAS_POR_SITUACAO',
  'COMPROVACOES_POR_META',
  'INSCRICOES_ABERTAS',
] as const;

export type IndicadorCodigo = (typeof INDICADORES)[number];

export interface ProjectIndicators {
  projetoId: string;
  geradoEm: string;
  participacaoPorAtividade: {
    atividadeId: string;
    titulo: string;
    data: string;
    modalidade: string;
    chamadaFeita: boolean;
    /** Já incluídos em `presentes`. */
    presentes: number;
    confirmadas: number;
    /** Presentes sem inscrição, marcados pelo nome na chamada. */
    avulsos: number;
  }[];
  participacaoPorModalidade: {
    modalidadeId: string;
    nome: string;
    atividades: number;
    pessoas: number;
  }[];
  metasPorSituacao: {
    rascunho: number;
    PENDENTE: number;
    EM_ANDAMENTO: number;
    CONCLUIDA: number;
  };
  comprovacoesPorMeta: {
    metaId: string;
    numero: string;
    objetivo: string;
    comprovacoes: number;
  }[];
  inscricoesAbertas: number;
}

export interface IndicatorChoice {
  indicadores: IndicadorCodigo[];
  disponiveis: IndicadorCodigo[];
  /** Sem escolha gravada: vale o padrão do perfil. */
  padrao: boolean;
}
