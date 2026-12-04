import { barWidth } from '@/components/bar-list';
import type { ProjectIndicators } from '@/types/indicadores';
import { indicatorBars } from './indicators';

const row = (
  atividadeId: string,
  values: Partial<ProjectIndicators['participacaoPorAtividade'][number]>,
) => ({
  atividadeId,
  titulo: 'Oficina de percussão',
  data: '2026-12-03',
  modalidade: 'Oficina',
  chamadaFeita: true,
  presentes: 0,
  confirmadas: 0,
  avulsos: 0,
  ...values,
});

function bars(rows: ProjectIndicators['participacaoPorAtividade']) {
  const data = { participacaoPorAtividade: rows } as ProjectIndicators;
  return indicatorBars('PARTICIPACAO_POR_ATIVIDADE', data);
}

describe('presenca por atividade', () => {
  it('os avulsos entram nos dois numeros e a barra nao passa de cheia', () => {
    const [comAvulsos, semAvulsos, semChamada] = bars([
      row('a', { presentes: 3, confirmadas: 1, avulsos: 2 }),
      row('b', { presentes: 10, confirmadas: 12 }),
      row('c', { chamadaFeita: false, confirmadas: 8 }),
    ]);

    expect(comAvulsos.text).toBe('3 de 3 presentes');
    expect(barWidth(comAvulsos, 1)).toBe(100);
    expect(semAvulsos.text).toBe('10 de 12 presentes');
    expect(barWidth(semAvulsos, 1)).toBe(83);
    expect(semChamada.text).toBe('Sem chamada · 8 confirmadas');
    expect(barWidth(semChamada, 1)).toBe(0);
  });

  it('com mais presentes que confirmadas e avulsos, a barra fica cheia', () => {
    const [mais, vazia] = bars([
      row('a', { presentes: 4, confirmadas: 1, avulsos: 2 }),
      row('b', { presentes: 0, confirmadas: 0, avulsos: 0 }),
    ]);

    expect(mais.text).toBe('4 de 3 presentes');
    expect(barWidth(mais, 1)).toBe(100);
    expect(vazia.text).toBe('0 de 0 presentes');
    expect(barWidth(vazia, 99)).toBe(0);
  });

  it('com avulsos, a barra mede os presentes contra confirmadas e avulsos', () => {
    const [parcial] = bars([row('a', { presentes: 3, confirmadas: 3, avulsos: 2 })]);

    expect(parcial.text).toBe('3 de 5 presentes');
    expect(barWidth(parcial, 1)).toBe(60);
  });
});
