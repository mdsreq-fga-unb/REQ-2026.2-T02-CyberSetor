export const TIPOS_PERGUNTA = [
  'TEXTO_CURTO',
  'TEXTO_LONGO',
  'ESCOLHA_UNICA',
  'MULTIPLA',
  'DATA',
  'SIM_NAO',
] as const;

export type TipoPergunta = (typeof TIPOS_PERGUNTA)[number];

/** Pergunta própria da inscrição, como a equipe configura. */
export interface Pergunta {
  id: string;
  atividadeId: string;
  versao: number;
  /** De 1 em diante, entre ativas e desativadas. */
  ordem: number;
  tipo: TipoPergunta;
  texto: string;
  /** Aparece para quem responde. */
  finalidade: string;
  obrigatoria: boolean;
  /** Só nas de escolha; vazio nos demais tipos. */
  opcoes: string[];
  ativa: boolean;
  /** Já recebeu resposta: só pode ser desativada ou reativada. */
  congelada: boolean;
}

/** Pergunta ativa no formulário público, na ordem da equipe. */
export type PerguntaPublica = Pick<
  Pergunta,
  'id' | 'tipo' | 'texto' | 'finalidade' | 'obrigatoria' | 'opcoes'
>;

export type RespostaValor = string | string[] | boolean;

/** Resposta guardada na inscrição, com o texto da pergunta. */
export interface RespostaInscricao {
  perguntaId: string;
  texto: string;
  tipo: TipoPergunta;
  valor: RespostaValor;
}

export interface CreateQuestionInput {
  tipo: TipoPergunta;
  texto: string;
  finalidade: string;
  obrigatoria: boolean;
  opcoes: string[];
}

export type UpdateQuestionInput = Partial<CreateQuestionInput> & {
  versao: number;
  ativa?: boolean;
};
