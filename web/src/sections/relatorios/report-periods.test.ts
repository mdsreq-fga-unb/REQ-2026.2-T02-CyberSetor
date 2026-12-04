import { periodChoices, validPeriod } from './report-periods';

describe('periodos prontos do relatorio', () => {
  it('projeto em andamento: projeto ate hoje, mes anterior inteiro e mes corrente ate hoje', () => {
    expect(periodChoices('2026-02-01', '2026-12-31', '2026-11-30')).toEqual([
      { key: 'projeto', label: 'Projeto inteiro, até hoje', from: '2026-02-01', to: '2026-11-30' },
      { key: '2026-10', label: 'Outubro de 2026', from: '2026-10-01', to: '2026-10-31' },
      { key: '2026-11', label: 'Novembro de 2026, até hoje', from: '2026-11-01', to: '2026-11-30' },
    ]);
  });

  it('projeto encerrado mostra o projeto inteiro e esconde os meses fora da vigencia', () => {
    expect(periodChoices('2026-01-01', '2026-06-30', '2026-11-30')).toEqual([
      { key: 'projeto', label: 'Projeto inteiro', from: '2026-01-01', to: '2026-06-30' },
    ]);
  });

  it('o mes anterior atravessa o ano e projeto ainda nao iniciado nao tem periodo pronto', () => {
    expect(periodChoices('2025-01-01', '2026-12-31', '2026-01-15')[1]).toEqual({
      key: '2025-12',
      label: 'Dezembro de 2025',
      from: '2025-12-01',
      to: '2025-12-31',
    });
    expect(periodChoices('2027-01-01', '2027-12-31', '2026-11-30')).toEqual([]);
  });

  it('parte que comeca ou termina no meio do mes recorta o mes nas datas da parte', () => {
    expect(periodChoices('2026-02-15', '2026-12-31', '2026-03-10')).toEqual([
      { key: 'projeto', label: 'Projeto inteiro, até hoje', from: '2026-02-15', to: '2026-03-10' },
      { key: '2026-02', label: 'Fevereiro de 2026', from: '2026-02-15', to: '2026-02-28' },
      { key: '2026-03', label: 'Março de 2026, até hoje', from: '2026-03-01', to: '2026-03-10' },
    ]);
    expect(periodChoices('2026-01-01', '2026-03-05', '2026-03-10')).toEqual([
      { key: 'projeto', label: 'Projeto inteiro', from: '2026-01-01', to: '2026-03-05' },
      { key: '2026-02', label: 'Fevereiro de 2026', from: '2026-02-01', to: '2026-02-28' },
      { key: '2026-03', label: 'Março de 2026', from: '2026-03-01', to: '2026-03-05' },
    ]);
  });

  it('periodo valido pede as duas datas completas e em ordem', () => {
    expect(validPeriod('2026-10-01', '2026-10-31')).toBe(true);
    expect(validPeriod('2026-10-31', '2026-10-01')).toBe(false);
    expect(validPeriod('0002-10-01', '2026-10-31')).toBe(false);
    expect(validPeriod('', '2026-10-31')).toBe(false);
  });
});
