import { ItemVisibilidade, Perfil } from '../generated/prisma/enums.js';

export const CONFIGURABLE_PROFILES = [
  Perfil.PRESIDENCIA_GESTAO,
  Perfil.NUCLEO_PEDAGOGICO,
  Perfil.ADMINISTRATIVO_FINANCEIRO,
  Perfil.CAPTACAO,
] as const;

export type ConfigurableProfile = (typeof CONFIGURABLE_PROFILES)[number];

export function isConfigurable(perfil: Perfil): perfil is ConfigurableProfile {
  return (CONFIGURABLE_PROFILES as readonly Perfil[]).includes(perfil);
}

/** Ordem das colunas: Gestão, Pedagógico, Adm.-financeiro, Captação. */
type Row = { rotulo: string; padrao: readonly [boolean, boolean, boolean, boolean] };

/** Padrão inicial da tabela "O que cada perfil vê", a partir da matriz 8.5.1. */
export const VISIBILITY_ITEMS: Record<ItemVisibilidade, Row> = {
  PLANO_CRONOGRAMA: {
    rotulo: 'Plano de trabalho: cronograma',
    padrao: [true, true, true, false],
  },
  PLANO_EQUIPES: {
    rotulo: 'Plano de trabalho: equipes e responsáveis',
    padrao: [true, true, true, false],
  },
  PLANO_COMPROVACAO: {
    rotulo: 'Plano de trabalho: comprovação',
    padrao: [true, true, false, false],
  },
  PLANO_ITENS: {
    rotulo: 'Plano de trabalho: itens da etapa',
    padrao: [true, false, true, false],
  },
  COMPROVACOES_IMAGENS: {
    rotulo: 'Comprovações: abrir as imagens',
    padrao: [true, true, false, false],
  },
  COMPROVANTES_DESPESA: {
    rotulo: 'Comprovantes de despesa (Fluxo de caixa)',
    padrao: [true, false, true, false],
  },
  NOMES_PESSOAS: {
    rotulo: 'Inscritos e presença: nomes das pessoas',
    padrao: [true, true, false, false],
  },
  DOCUMENTO_COMPLETO: {
    rotulo: 'CPF e CNPJ: mostrar o número completo',
    padrao: [true, false, true, false],
  },
  COLABORADORES: {
    rotulo: 'Equipe e colaboradores',
    padrao: [true, true, true, false],
  },
};

export function defaultVisibility(perfil: Perfil, item: ItemVisibilidade): boolean {
  if (!isConfigurable(perfil)) return false;
  return VISIBILITY_ITEMS[item].padrao[CONFIGURABLE_PROFILES.indexOf(perfil)];
}
