import type { Activity } from '@/types/atividades';
import type { ProjectFile } from '@/types/arquivos';
import type { Goal } from '@/types/metas';
import { goalSignal, measurementMeans, missingEvidence } from './goal-signal';

const TODAY = '2026-11-30';

function goal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'meta',
    rascunho: false,
    camposFaltantes: [],
    situacao: 'EM_ANDAMENTO',
    resultado: null,
    periodoFim: '2027-06-30',
    ...overrides,
  } as Goal;
}

function activity(id: string, data: string, metaId = 'meta'): Activity {
  return { id, data, horaInicio: null, titulo: id, metas: [{ id: metaId }] } as Activity;
}

function file(dataReferencia: string): ProjectFile {
  return { dataReferencia } as ProjectFile;
}

describe('sinal da meta', () => {
  it('rascunho diz o que falta', () => {
    const signal = goalSignal(
      goal({ rascunho: true, camposFaltantes: ['periodoFim', 'formaComprovacao'] }),
      TODAY,
      true,
    );
    expect(signal).toMatchObject({
      label: 'Rascunho',
      phrase: 'falta fim do período e meios de aferição',
    });
  });

  it('o selo segue a situacao: reaberta com resultado cumprido volta ao prazo', () => {
    const cumprida = {
      periodoFim: '2026-01-01',
      resultado: { alcance: 'CUMPRIDA', dataReferencia: '2026-10-05' } as Goal['resultado'],
    };
    expect(goalSignal(goal({ ...cumprida, situacao: 'CONCLUIDA' }), TODAY, true)).toMatchObject({
      label: 'Concluída',
      phrase: 'concluída em 05/10',
    });
    expect(goalSignal(goal({ ...cumprida, situacao: 'EM_ANDAMENTO' }), TODAY, true)).toMatchObject({
      label: 'Atrasada',
      phrase: 'o prazo venceu em 01/01/2026',
    });
  });

  it('prazo vencido vem antes da falta', () => {
    expect(goalSignal(goal({ periodoFim: '2026-11-29' }), TODAY, true)).toMatchObject({
      label: 'Atrasada',
      phrase: 'o prazo venceu em 29/11/2026',
    });
  });

  it('prazo em ate 30 dias pede atencao e soma a falta', () => {
    expect(goalSignal(goal({ periodoFim: '2026-12-17' }), TODAY, true)).toMatchObject({
      label: 'Atenção',
      phrase: 'vence em 17 dias e falta comprovação',
    });
    expect(goalSignal(goal({ periodoFim: '2026-12-30' }), TODAY, false).phrase).toBe(
      'vence em 30 dias',
    );
    expect(goalSignal(goal({ periodoFim: TODAY }), TODAY, false).phrase).toBe('vence hoje');
  });

  it('falta sem prazo perto pede atencao; sem nada, fica no prazo', () => {
    expect(goalSignal(goal(), TODAY, true)).toMatchObject({
      label: 'Atenção',
      phrase: 'falta comprovação de atividade já realizada',
    });
    expect(goalSignal(goal({ periodoFim: '2026-12-31' }), TODAY, false)).toMatchObject({
      label: 'No prazo',
      phrase: 'prazo em 31/12/2026',
    });
  });
});

describe('falta de comprovacao', () => {
  const activities = [
    activity('antiga', '2026-10-01'),
    activity('recente', '2026-11-20'),
    activity('futura', '2026-12-10'),
    activity('outra-meta', '2026-11-25', 'outra'),
  ];

  it('aponta a atividade realizada mais recente sem comprovacao a partir da data dela', () => {
    expect(missingEvidence(goal(), activities, [file('2026-11-19')], TODAY)?.id).toBe('recente');
  });

  it('comprovacao no dia da atividade ou depois tira a falta', () => {
    expect(missingEvidence(goal(), activities, [file('2026-11-20')], TODAY)).toBeNull();
  });

  it('atividade de hoje ainda nao conta como realizada', () => {
    expect(missingEvidence(goal(), [activity('hoje', TODAY)], [], TODAY)).toBeNull();
  });

  it('meta concluida ou em rascunho nao tem falta', () => {
    expect(missingEvidence(goal({ situacao: 'CONCLUIDA' }), activities, [], TODAY)).toBeNull();
    expect(missingEvidence(goal({ rascunho: true }), activities, [], TODAY)).toBeNull();
  });

  it('meta reaberta com resultado cumprido volta a cobrar a comprovacao', () => {
    const resultado = { alcance: 'CUMPRIDA', dataReferencia: '2026-10-05' } as Goal['resultado'];
    expect(
      missingEvidence(goal({ situacao: 'CONCLUIDA', resultado }), activities, [], TODAY),
    ).toBeNull();
    expect(
      missingEvidence(goal({ situacao: 'EM_ANDAMENTO', resultado }), activities, [], TODAY)?.id,
    ).toBe('recente');
  });
});

describe('meios de afericao', () => {
  it('separa por linha ou ponto e virgula e descarta vazios', () => {
    expect(measurementMeans('Listas de presença;\nRelatório fotográfico.\n\n')).toEqual([
      'Listas de presença',
      'Relatório fotográfico',
    ]);
    expect(measurementMeans(null)).toEqual([]);
  });
});
