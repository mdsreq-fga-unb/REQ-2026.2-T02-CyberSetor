import { compareGoalNumber, goalNumber, stepText, stepTexts } from './goal-steps.js';

describe('etapas da meta', () => {
  it('numera a meta pela ordem e a etapa dentro da meta', () => {
    expect(goalNumber(3, null)).toBe('3');
    expect(goalNumber(2, { ordem: 1 })).toBe('1.2');
  });

  it.each([
    ['Etapa 1.3 - Ensaio aberto', 'Ensaio aberto'],
    ['etapa 1.3 – Ensaio aberto', 'Ensaio aberto'],
    ['Etapa 2: Ensaio aberto', 'Ensaio aberto'],
    ['1.3) Ensaio aberto', 'Ensaio aberto'],
    ['1.3: Ensaio aberto', 'Ensaio aberto'],
    ['1.3 - Ensaio aberto', 'Ensaio aberto'],
    ['1.3. Ensaio aberto', 'Ensaio aberto'],
    ['  Ensaio aberto  ', 'Ensaio aberto'],
  ])('tira o prefixo de "%s"', (line, text) => {
    expect(stepText(line)).toBe(text);
  });

  it('mantem o numero que faz parte do texto', () => {
    expect(stepText('120 jovens nas oficinas')).toBe('120 jovens nas oficinas');
    expect(stepText('Oficina 1.3: percussão')).toBe('Oficina 1.3: percussão');
  });

  it('ignora linhas vazias ou so com o prefixo', () => {
    expect(stepTexts(['Etapa 1.1 - Ensaio', '', '   ', 'Etapa 1.2 -', '1.3) Desfile'])).toEqual([
      'Ensaio',
      'Desfile',
    ]);
  });
});

describe('compareGoalNumber', () => {
  it('poe a meta antes das suas etapas e as etapas pela ordem', () => {
    const meta = (ordem: number, pai: number | null = null) => ({
      ordem,
      metaPai: pai === null ? null : { ordem: pai },
    });
    const sorted = [meta(2), meta(2, 1), meta(1, 2), meta(1), meta(1, 1)]
      .sort(compareGoalNumber)
      .map((item) => goalNumber(item.ordem, item.metaPai));
    expect(sorted).toEqual(['1', '1.1', '1.2', '2', '2.1']);
  });
});
