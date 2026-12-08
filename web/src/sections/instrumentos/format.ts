import { formatDate, formatDayMonth } from '@/lib/br';
import type { Instrument, InstrumentSituation, InstrumentType } from '@/types/instrumentos';

export const INSTRUMENT_TYPES: Record<InstrumentType, string> = {
  TERMO_FOMENTO: 'Termo de fomento',
  TERMO_COLABORACAO: 'Termo de colaboração',
  CONVENIO: 'Convênio',
  EDITAL: 'Edital',
  EMENDA: 'Emenda parlamentar',
  PARCERIA: 'Parceria',
};

/** Na ordem do caminho do projeto, da captação à execução. */
export const INSTRUMENT_SITUATIONS: Record<InstrumentSituation, string> = {
  APLICADO: 'Aplicado',
  APROVADO: 'Aprovado',
  CONTA_ABERTA: 'Conta aberta',
  AGUARDANDO_RECURSO: 'Aguardando recurso',
  EM_EXECUCAO: 'Em execução',
  TRAVADO: 'Travado',
};

/** Antes da execução: da proposta enviada ao recurso que ainda não chegou. */
export const CAPTURE_SITUATIONS: readonly InstrumentSituation[] = [
  'APLICADO',
  'APROVADO',
  'CONTA_ABERTA',
  'AGUARDANDO_RECURSO',
];

export function inCapture(instrument: Pick<Instrument, 'situacao'>): boolean {
  return CAPTURE_SITUATIONS.includes(instrument.situacao);
}

export function situationVariant(
  situacao: InstrumentSituation,
): 'outline' | 'secondary' | 'warning' {
  if (situacao === 'TRAVADO') return 'warning';
  if (situacao === 'APLICADO') return 'outline';
  return 'secondary';
}

export function situationDetail(instrument: Instrument): string {
  const parts = [
    instrument.situacaoDesde && `desde ${formatDayMonth(instrument.situacaoDesde)}`,
    instrument.situacaoPrevisao && `previsão ${formatDate(instrument.situacaoPrevisao)}`,
  ];
  return parts.filter(Boolean).join(' · ');
}

export function instrumentName(instrument: Instrument, firstPartTitle?: string): string {
  return (
    instrument.nome ??
    firstPartTitle ??
    `${INSTRUMENT_TYPES[instrument.tipo]} · ${instrument.orgaoConcedente}`
  );
}

/** Tamanho máximo do documento formal, o mesmo da API (20 MB). */
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

export const DOCUMENT_ACCEPT =
  '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function documentKind(contentType: string): string {
  return contentType === 'application/pdf' ? 'PDF' : 'DOCX';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

/** Conferência antes do envio; a API confere o conteúdo de novo. */
export function documentFileProblem(file: File): string | null {
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'O documento formal precisa ser PDF ou DOCX.';
  if (file.size > MAX_DOCUMENT_BYTES) return 'O arquivo passa de 20 MB.';
  if (file.size === 0) return 'O arquivo está vazio.';
  return null;
}
