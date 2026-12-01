export type InstrumentType =
  'TERMO_FOMENTO' | 'TERMO_COLABORACAO' | 'CONVENIO' | 'EDITAL' | 'EMENDA' | 'PARCERIA';

export type InstrumentSituation =
  'APLICADO' | 'APROVADO' | 'CONTA_ABERTA' | 'AGUARDANDO_RECURSO' | 'EM_EXECUCAO' | 'TRAVADO';

export interface Instrument {
  id: string;
  versao: number;
  tipo: InstrumentType;
  nome: string | null;
  codigo: string | null;
  numeroInstrumento: string | null;
  orgaoConcedente: string;
  numeroProcesso: string;
  valorGlobal: string;
  dataCelebracao: string;
  vigenciaInicio: string;
  vigenciaFim: string;
  ativo: boolean;
  documentoFormalEm: string | null;
  situacao: InstrumentSituation;
  situacaoObservacao: string | null;
  situacaoPrevisao: string | null;
  situacaoDesde: string;
}

export type InstrumentInput = Omit<
  Instrument,
  | 'id'
  | 'versao'
  | 'ativo'
  | 'documentoFormalEm'
  | 'situacao'
  | 'situacaoObservacao'
  | 'situacaoPrevisao'
  | 'situacaoDesde'
>;

export interface InstrumentSituationInput {
  situacao: InstrumentSituation;
  observacao: string | null;
  previsao: string | null;
}

export interface SavedInstrument {
  instrumento: Instrument;
  numeroProcessoRepetido: boolean;
}

export interface InstrumentDocument {
  nomeArquivo: string;
  tipoConteudo: string;
  tamanho: number;
  sha256: string;
  enviadoEm: string;
  enviadoPor: { id: string; nome: string };
  url?: string;
  expiraEm?: string;
}
