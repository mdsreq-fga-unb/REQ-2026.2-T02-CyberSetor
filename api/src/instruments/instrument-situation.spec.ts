import { SituacaoInstrumento } from '../generated/prisma/enums.js';
import { blankToNull, situationChange } from './instrument-situation.js';

const TRAVADO = {
  situacao: SituacaoInstrumento.TRAVADO,
  situacaoObservacao: 'Aguardando assinatura do aditivo',
  situacaoPrevisao: '2026-12-15',
};

describe('mudança de situação do instrumento', () => {
  it('mantém observação e previsão ausentes e aponta só a situação', () => {
    const { next, changed } = situationChange(TRAVADO, {
      situacao: SituacaoInstrumento.AGUARDANDO_RECURSO,
    });

    expect(next).toEqual({ ...TRAVADO, situacao: SituacaoInstrumento.AGUARDANDO_RECURSO });
    expect(changed).toEqual(['situacao']);
  });

  it('nulo ou texto vazio limpa a observação e a previsão', () => {
    const { next, changed } = situationChange(TRAVADO, {
      situacao: SituacaoInstrumento.EM_EXECUCAO,
      observacao: '',
      previsao: null,
    });

    expect(next).toEqual({
      situacao: SituacaoInstrumento.EM_EXECUCAO,
      situacaoObservacao: null,
      situacaoPrevisao: null,
    });
    expect(changed).toEqual(['situacao', 'situacaoObservacao', 'situacaoPrevisao']);
  });

  it('mesmos valores não apontam mudança', () => {
    const { changed } = situationChange(TRAVADO, {
      situacao: SituacaoInstrumento.TRAVADO,
      observacao: TRAVADO.situacaoObservacao,
      previsao: TRAVADO.situacaoPrevisao,
    });

    expect(changed).toEqual([]);
  });

  it('muda só a previsão mantendo a situação', () => {
    const { changed } = situationChange(TRAVADO, {
      situacao: SituacaoInstrumento.TRAVADO,
      previsao: '2027-01-10',
    });

    expect(changed).toEqual(['situacaoPrevisao']);
  });
});

describe('texto opcional em branco', () => {
  it.each([
    [undefined, null],
    [null, null],
    ['', null],
    ['INS 061', 'INS 061'],
  ])('%s vira %s', (value, expected) => {
    expect(blankToNull(value)).toBe(expected);
  });
});
