import type { Perfil } from '@/auth/types';
import { PASTAS, type Pasta } from '@/types/arquivos';

export const PASTA_LABEL: Record<Pasta, string> = {
  COMUNICACAO: 'Comunicação',
  DOCUMENTOS_GESTAO: 'Documentos de gestão',
  EXECUCAO_TECNICA: 'Execução técnica',
  FLUXO_CAIXA: 'Fluxo de caixa',
  MONITORAMENTO: 'Monitoramento',
  DOCUMENTACAO: 'Documentação',
};

const CASH_FLOW: readonly Perfil[] = [
  'ADMINISTRATIVO_FINANCEIRO',
  'PRESIDENCIA_GESTAO',
  'ADMINISTRACAO_SISTEMA',
];
const READERS: readonly Perfil[] = [
  'PRESIDENCIA_GESTAO',
  'NUCLEO_PEDAGOGICO',
  'ADMINISTRATIVO_FINANCEIRO',
];
const SENDERS: readonly Perfil[] = ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO'];

export function visibleFolders(perfil: Perfil | undefined): Pasta[] {
  if (!perfil) return [];
  return PASTAS.filter((pasta) =>
    pasta === 'FLUXO_CAIXA' ? CASH_FLOW.includes(perfil) : READERS.includes(perfil),
  );
}

export function sendableFolders(perfil: Perfil | undefined): Pasta[] {
  if (!perfil) return [];
  return PASTAS.filter((pasta) =>
    pasta === 'FLUXO_CAIXA' ? CASH_FLOW.includes(perfil) : SENDERS.includes(perfil),
  );
}

export const FILE_ACCEPT =
  '.pdf,.docx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png';

export const MAX_FILE_BYTES = 20 * 1024 * 1024;

/** Conferência antes do envio; a API confere o conteúdo de novo. */
export function fileProblem(file: File): string | null {
  if (!/\.(pdf|docx|jpe?g|png)$/i.test(file.name)) {
    return 'O arquivo precisa ser PDF, DOCX, JPG ou PNG.';
  }
  if (file.size > MAX_FILE_BYTES) return 'O arquivo passa de 20 MB.';
  return null;
}
