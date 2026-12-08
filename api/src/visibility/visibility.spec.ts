import { describe, expect, it } from 'vitest';
import { ItemVisibilidade, Perfil } from '../generated/prisma/enums.js';
import { defaultVisibility } from './visibility.js';

describe('padrão de "O que cada perfil vê"', () => {
  it('segue a tabela de perfis: nomes para Gestão e Pedagógico, despesas para Gestão e financeiro', () => {
    const quem = (item: ItemVisibilidade) =>
      Object.values(Perfil).filter((perfil) => defaultVisibility(perfil, item));
    expect(quem(ItemVisibilidade.NOMES_PESSOAS)).toEqual([
      Perfil.PRESIDENCIA_GESTAO,
      Perfil.NUCLEO_PEDAGOGICO,
    ]);
    expect(quem(ItemVisibilidade.COMPROVANTES_DESPESA)).toEqual([
      Perfil.PRESIDENCIA_GESTAO,
      Perfil.ADMINISTRATIVO_FINANCEIRO,
    ]);
    expect(quem(ItemVisibilidade.PLANO_COMPROVACAO)).toEqual([
      Perfil.PRESIDENCIA_GESTAO,
      Perfil.NUCLEO_PEDAGOGICO,
    ]);
  });

  it('a Captação não vê nenhum item, e perfil fora da tabela também não', () => {
    for (const item of Object.values(ItemVisibilidade)) {
      expect(defaultVisibility(Perfil.CAPTACAO, item)).toBe(false);
      expect(defaultVisibility(Perfil.CONCEDENTE_AUDITORIA, item)).toBe(false);
      expect(defaultVisibility(Perfil.ADMINISTRACAO_SISTEMA, item)).toBe(false);
    }
  });
});
