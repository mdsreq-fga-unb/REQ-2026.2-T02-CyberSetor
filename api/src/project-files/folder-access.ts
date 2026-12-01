import { PastaArquivo, Perfil } from '../generated/prisma/enums.js';

const RESTRICTED_FOLDER_PROFILES: readonly Perfil[] = [
  Perfil.ADMINISTRATIVO_FINANCEIRO,
  Perfil.PRESIDENCIA_GESTAO,
  Perfil.ADMINISTRACAO_SISTEMA,
];

export const PROJECT_FILE_READERS: readonly Perfil[] = [
  Perfil.PRESIDENCIA_GESTAO,
  Perfil.NUCLEO_PEDAGOGICO,
  Perfil.ADMINISTRATIVO_FINANCEIRO,
];

export const PROJECT_FILE_EDITORS: readonly Perfil[] = [
  Perfil.PRESIDENCIA_GESTAO,
  Perfil.NUCLEO_PEDAGOGICO,
];

/** Perfis com acesso a alguma pasta; a pasta decide o resto. */
export const PROJECT_FILE_PROFILES: Perfil[] = [
  ...new Set([...PROJECT_FILE_READERS, ...PROJECT_FILE_EDITORS, ...RESTRICTED_FOLDER_PROFILES]),
];

/** Fluxo de caixa só para o financeiro, a gestão e a administração do sistema. */
export function canSeeFolder(perfil: Perfil, pasta: PastaArquivo): boolean {
  if (pasta === PastaArquivo.FLUXO_CAIXA) return RESTRICTED_FOLDER_PROFILES.includes(perfil);
  return PROJECT_FILE_READERS.includes(perfil);
}

export function canWriteFolder(perfil: Perfil, pasta: PastaArquivo): boolean {
  if (pasta === PastaArquivo.FLUXO_CAIXA) return RESTRICTED_FOLDER_PROFILES.includes(perfil);
  return PROJECT_FILE_EDITORS.includes(perfil);
}

export function visibleFolders(perfil: Perfil): PastaArquivo[] {
  return Object.values(PastaArquivo).filter((pasta) => canSeeFolder(perfil, pasta));
}
