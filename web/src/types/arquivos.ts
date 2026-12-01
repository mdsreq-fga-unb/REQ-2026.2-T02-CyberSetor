export const PASTAS = [
  'COMUNICACAO',
  'DOCUMENTOS_GESTAO',
  'EXECUCAO_TECNICA',
  'FLUXO_CAIXA',
  'MONITORAMENTO',
  'DOCUMENTACAO',
] as const;

export type Pasta = (typeof PASTAS)[number];

export interface ProjectFile {
  id: string;
  projetoId: string;
  pasta: Pasta;
  metas: { id: string; ordem: number; objetivo: string }[];
  atividade: { id: string; titulo: string } | null;
  dataReferencia: string;
  descricao: string;
  nomeArquivo: string;
  tipoConteudo: string;
  tamanho: number;
  enviadoPor: { id: string; nome: string };
  enviadoEm: string;
}

export interface ProjectFileDownload extends ProjectFile {
  url: string;
  expiraEm: string;
}

export interface UploadProjectFileInput {
  arquivo: File;
  pasta: Pasta;
  dataReferencia: string;
  descricao: string;
  metaIds: string[];
  atividadeId?: string;
}
