import { PastaArquivo, Perfil } from '../generated/prisma/enums.js';
import { canSeeFolder, canWriteFolder, visibleFolders } from './folder-access.js';

describe('acesso às pastas do projeto', () => {
  it('fluxo de caixa só para o financeiro, a gestão e a administração do sistema', () => {
    const pasta = PastaArquivo.FLUXO_CAIXA;
    for (const perfil of [
      Perfil.ADMINISTRATIVO_FINANCEIRO,
      Perfil.PRESIDENCIA_GESTAO,
      Perfil.ADMINISTRACAO_SISTEMA,
    ]) {
      expect(canSeeFolder(perfil, pasta)).toBe(true);
      expect(canWriteFolder(perfil, pasta)).toBe(true);
    }
    for (const perfil of [Perfil.NUCLEO_PEDAGOGICO, Perfil.CONCEDENTE_AUDITORIA]) {
      expect(canSeeFolder(perfil, pasta)).toBe(false);
      expect(canWriteFolder(perfil, pasta)).toBe(false);
    }
  });

  it('as demais pastas: leem gestão, núcleo e financeiro; gravam gestão e núcleo', () => {
    const pasta = PastaArquivo.EXECUCAO_TECNICA;
    expect(canSeeFolder(Perfil.ADMINISTRATIVO_FINANCEIRO, pasta)).toBe(true);
    expect(canWriteFolder(Perfil.ADMINISTRATIVO_FINANCEIRO, pasta)).toBe(false);
    expect(canWriteFolder(Perfil.NUCLEO_PEDAGOGICO, pasta)).toBe(true);
    expect(canWriteFolder(Perfil.PRESIDENCIA_GESTAO, pasta)).toBe(true);
    expect(canSeeFolder(Perfil.ADMINISTRACAO_SISTEMA, pasta)).toBe(false);
    expect(canSeeFolder(Perfil.CONCEDENTE_AUDITORIA, pasta)).toBe(false);
  });

  it('a administração do sistema vê só o fluxo de caixa', () => {
    expect(visibleFolders(Perfil.ADMINISTRACAO_SISTEMA)).toEqual([PastaArquivo.FLUXO_CAIXA]);
    expect(visibleFolders(Perfil.NUCLEO_PEDAGOGICO)).not.toContain(PastaArquivo.FLUXO_CAIXA);
    expect(visibleFolders(Perfil.PRESIDENCIA_GESTAO)).toHaveLength(6);
  });
});
