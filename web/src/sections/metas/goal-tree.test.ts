import type { Activity } from '@/types/atividades';
import type { Goal } from '@/types/metas';
import { goalSignal } from './goal-signal';
import {
  evidentlyMissing,
  goalLabel,
  goalNumber,
  goalTree,
  leaves,
  nodeSignal,
  parentSignal,
  pastedSteps,
} from './goal-tree';

const TODAY = '2026-11-30';

function goal(id: string, overrides: Partial<Goal> = {}): Goal {
  return {
    id,
    ordem: 1,
    metaPaiId: null,
    rascunho: false,
    camposFaltantes: [],
    situacao: 'EM_ANDAMENTO',
    resultado: null,
    comprovacoes: 0,
    periodoFim: '2027-06-30',
    ...overrides,
  } as Goal;
}

const META_1 = goal('m1', { ordem: 1, numero: '1' });
const META_2 = goal('m2', { ordem: 2, numero: '2' });
const ETAPA_12 = goal('e12', { ordem: 2, numero: '1.2', metaPaiId: 'm1' });
const ETAPA_11 = goal('e11', { ordem: 1, numero: '1.1', metaPaiId: 'm1' });

describe('arvore de metas e etapas', () => {
  it('monta as metas na ordem com as etapas dentro, e as folhas', () => {
    const tree = goalTree([ETAPA_12, META_2, ETAPA_11, META_1]);
    expect(tree.map((node) => [node.goal.id, node.steps.map((step) => step.id)])).toEqual([
      ['m1', ['e11', 'e12']],
      ['m2', []],
    ]);
    expect(leaves([ETAPA_12, META_2, ETAPA_11, META_1]).map((item) => item.id)).toEqual([
      'e11',
      'e12',
      'm2',
    ]);
  });

  it('etapa cuja meta nao veio fica solta, sem sumir', () => {
    expect(goalTree([ETAPA_11]).map((node) => node.goal.id)).toEqual(['e11']);
  });

  it('numero vem da API e, sem ele, da ordem', () => {
    expect(goalNumber(ETAPA_12)).toBe('1.2');
    expect(goalNumber(goal('x', { ordem: 4, numero: undefined }))).toBe('4');
    expect(goalLabel(ETAPA_12)).toBe('Etapa 1.2');
    expect(goalLabel(META_1)).toBe('Meta 1');
  });
});

describe('sinal da meta com etapas', () => {
  const late = goalSignal(goal('a', { periodoFim: '2026-10-31' }), TODAY, false);
  const attention = goalSignal(goal('b', { periodoFim: '2026-12-10' }), TODAY, false);
  const onTime = goalSignal(goal('c'), TODAY, false);
  const done = goalSignal(goal('d', { situacao: 'CONCLUIDA' }), TODAY, false);
  const draft = goalSignal(
    goal('e', { rascunho: true, camposFaltantes: ['indicador'] }),
    TODAY,
    false,
  );

  it('fica com o pior entre as etapas e conta quantas', () => {
    expect(parentSignal([onTime, late, attention])).toMatchObject({
      label: 'Atrasada',
      phrase: '1 etapa atrasada',
    });
    expect(parentSignal([attention, attention, done])).toMatchObject({
      label: 'Atenção',
      phrase: '2 etapas pedem atenção',
    });
    expect(parentSignal([draft, onTime])).toMatchObject({
      label: 'Rascunho',
      phrase: '1 etapa em rascunho',
    });
  });

  it('no prazo conta as concluidas, e so fica concluida quando todas estao', () => {
    expect(parentSignal([onTime, done])).toMatchObject({
      label: 'No prazo',
      phrase: '1 de 2 etapas concluídas',
    });
    expect(parentSignal([done, done])).toMatchObject({
      label: 'Concluída',
      phrase: 'as 2 etapas estão concluídas',
    });
  });

  it('meta sem etapas usa o proprio sinal', () => {
    expect(
      nodeSignal({ goal: goal('m', { periodoFim: '2026-10-31' }), steps: [] }, [], TODAY),
    ).toMatchObject({ label: 'Atrasada' });
  });
});

describe('falta de comprovacao vista da lista', () => {
  const activity = { id: 'a', data: '2026-11-10', metas: [{ id: 'm' }] } as Activity;

  it('so quando ja houve atividade e a folha nao tem nenhuma comprovacao', () => {
    expect(evidentlyMissing(goal('m'), [activity], TODAY)).toBe(true);
    expect(evidentlyMissing(goal('m', { comprovacoes: 1 }), [activity], TODAY)).toBe(false);
    expect(evidentlyMissing(goal('m'), [{ ...activity, data: '2026-12-10' }], TODAY)).toBe(false);
    expect(evidentlyMissing(goal('m'), undefined, TODAY)).toBe(false);
  });
});

describe('etapas coladas', () => {
  it('tira o numero do quadro e as linhas vazias', () => {
    expect(
      pastedSteps(
        'Etapa 1.3 - Ensaio aberto\n\n1.4) Desfile\r\n1.5: Prestação\n  2. Avaliação  \nSem número',
      ),
    ).toEqual(['Ensaio aberto', 'Desfile', 'Prestação', 'Avaliação', 'Sem número']);
  });
});
