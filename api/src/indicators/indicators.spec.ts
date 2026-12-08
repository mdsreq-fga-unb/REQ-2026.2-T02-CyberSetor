import { describe, expect, it } from 'vitest';
import { Perfil, SituacaoMeta } from '../generated/prisma/enums.js';
import {
  availableIndicators,
  defaultIndicators,
  goalsBySituation,
  participationByModality,
} from './indicators.js';

describe('participação por modalidade', () => {
  it('conta pessoas distintas na chamada e as confirmadas das atividades sem chamada', () => {
    const oficina = { modalidadeId: 'm1', modalidade: 'Oficina contínua' };
    expect(
      participationByModality([
        { ...oficina, chamadaFeita: true, presentes: ['ana', 'bia', null], confirmados: ['ana'] },
        { ...oficina, chamadaFeita: true, presentes: ['ana', null], confirmados: ['caio'] },
        { ...oficina, chamadaFeita: false, presentes: [], confirmados: ['bia', 'duda'] },
        {
          modalidadeId: 'm2',
          modalidade: 'Apresentação',
          chamadaFeita: false,
          presentes: [],
          confirmados: [],
        },
      ]),
    ).toEqual([
      { modalidadeId: 'm2', nome: 'Apresentação', atividades: 1, pessoas: 0 },
      { modalidadeId: 'm1', nome: 'Oficina contínua', atividades: 3, pessoas: 5 },
    ]);
  });
});

describe('metas por situação', () => {
  it('conta o rascunho à parte da situação', () => {
    expect(
      goalsBySituation([
        { situacao: SituacaoMeta.PENDENTE, rascunho: true },
        { situacao: SituacaoMeta.PENDENTE, rascunho: false },
        { situacao: SituacaoMeta.CONCLUIDA, rascunho: false },
      ]),
    ).toEqual({ rascunho: 1, PENDENTE: 1, EM_ANDAMENTO: 0, CONCLUIDA: 1 });
  });
});

describe('escolha de indicadores', () => {
  it('cada perfil do projeto começa com dois; os demais não têm indicadores do projeto', () => {
    expect(defaultIndicators(Perfil.ADMINISTRATIVO_FINANCEIRO)).toEqual([
      'METAS_POR_SITUACAO',
      'COMPROVACOES_POR_META',
    ]);
    expect(availableIndicators(Perfil.NUCLEO_PEDAGOGICO)).toHaveLength(5);
    for (const perfil of [
      Perfil.CAPTACAO,
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
    ]) {
      expect(availableIndicators(perfil)).toEqual([]);
      expect(defaultIndicators(perfil)).toEqual([]);
    }
  });
});
