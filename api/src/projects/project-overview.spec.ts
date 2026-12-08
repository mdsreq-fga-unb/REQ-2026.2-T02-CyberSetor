import { missingEvidence, type OverviewGoal } from './project-overview.js';

const TODAY = '2026-11-20';

function goal(overrides: Partial<OverviewGoal> = {}): OverviewGoal {
  return {
    id: 'meta-1',
    ordem: 1,
    numero: '1',
    objetivo: 'Oficinas de dança',
    concluida: false,
    rascunho: false,
    atividades: [
      { id: 'a1', titulo: 'Oficina 1', data: '2026-11-03' },
      { id: 'a2', titulo: 'Oficina 2', data: '2026-11-10' },
      { id: 'a3', titulo: 'Oficina 3', data: '2026-11-25' },
    ],
    comprovacoes: [],
    ...overrides,
  };
}

describe('comprovacoes que faltam na visao geral', () => {
  it('aponta a atividade realizada mais recente quando nao ha comprovacao', () => {
    expect(missingEvidence([goal()], TODAY)).toEqual([
      {
        metaId: 'meta-1',
        metaOrdem: 1,
        numero: '1',
        metaObjetivo: 'Oficinas de dança',
        atividadeId: 'a2',
        atividadeTitulo: 'Oficina 2',
        atividadeData: '2026-11-10',
      },
    ]);
  });

  it('leva o numero completo da etapa, e nao so a ordem dentro da meta', () => {
    expect(missingEvidence([goal({ ordem: 2, numero: '1.2' })], TODAY)).toMatchObject([
      { metaOrdem: 2, numero: '1.2' },
    ]);
  });

  it('comprovacao anterior a ultima atividade nao basta', () => {
    expect(missingEvidence([goal({ comprovacoes: ['2026-11-09'] })], TODAY)).toHaveLength(1);
  });

  it('comprovacao do dia da atividade ou posterior resolve a falta', () => {
    expect(missingEvidence([goal({ comprovacoes: ['2026-11-10'] })], TODAY)).toEqual([]);
    expect(missingEvidence([goal({ comprovacoes: ['2026-11-15'] })], TODAY)).toEqual([]);
  });

  it('atividade de hoje ou futura ainda nao pede comprovacao', () => {
    const atividades = [
      { id: 'hoje', titulo: 'Hoje', data: TODAY },
      { id: 'futura', titulo: 'Futura', data: '2026-12-01' },
    ];
    expect(missingEvidence([goal({ atividades })], TODAY)).toEqual([]);
  });

  it('meta concluida ou em rascunho nao entra', () => {
    expect(missingEvidence([goal({ concluida: true }), goal({ rascunho: true })], TODAY)).toEqual(
      [],
    );
  });

  it('empate de data escolhe a atividade de forma estavel', () => {
    const atividades = [
      { id: 'b', titulo: 'Oficina B', data: '2026-11-10' },
      { id: 'a', titulo: 'Oficina A', data: '2026-11-10' },
    ];
    expect(missingEvidence([goal({ atividades })], TODAY)[0]?.atividadeId).toBe('a');
  });
});
