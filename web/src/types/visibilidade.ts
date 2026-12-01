import type { Perfil } from '@/auth/types';

export type ItemVisibilidade =
  | 'PLANO_CRONOGRAMA'
  | 'PLANO_EQUIPES'
  | 'PLANO_COMPROVACAO'
  | 'PLANO_ITENS'
  | 'COMPROVACOES_IMAGENS'
  | 'COMPROVANTES_DESPESA'
  | 'NOMES_PESSOAS'
  | 'DOCUMENTO_COMPLETO'
  | 'COLABORADORES';

export interface VisibilityItem {
  item: ItemVisibilidade;
  rotulo: string;
  permitido: Partial<Record<Perfil, boolean>>;
}

export interface Visibility {
  perfis: Perfil[];
  itens: VisibilityItem[];
}

export interface VisibilityChange {
  perfil: Perfil;
  item: ItemVisibilidade;
  permitido: boolean;
}
