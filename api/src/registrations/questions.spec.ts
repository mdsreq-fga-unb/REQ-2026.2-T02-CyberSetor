import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { TipoPergunta } from '../generated/prisma/enums.js';
import { checkAnswers, questionOptions, type AskedQuestion } from './questions.js';

function codeOf(fn: () => unknown): { code: string; details: unknown } {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    return (error as BadRequestException).getResponse() as { code: string; details: unknown };
  }
  throw new Error('esperava recusa');
}

const question = (
  id: string,
  tipo: TipoPergunta,
  obrigatoria = false,
  opcoes: string[] = [],
): AskedQuestion => ({ id, tipo, obrigatoria, opcoes });

const CURTA = question('curta', TipoPergunta.TEXTO_CURTO, true);
const LONGA = question('longa', TipoPergunta.TEXTO_LONGO);
const UNICA = question('unica', TipoPergunta.ESCOLHA_UNICA, false, ['Manhã', 'Tarde']);
const VARIAS = question('varias', TipoPergunta.MULTIPLA, false, ['Surdo', 'Caixa', 'Tamborim']);
const DATA = question('data', TipoPergunta.DATA);
const SIM_NAO = question('simnao', TipoPergunta.SIM_NAO);
const TODAS = [CURTA, LONGA, UNICA, VARIAS, DATA, SIM_NAO];

describe('opções da pergunta', () => {
  it('escolha leva de 2 a 8 opções preenchidas e sem repetir, já sem espaços', () => {
    expect(questionOptions(TipoPergunta.ESCOLHA_UNICA, [' Manhã ', 'Tarde'])).toEqual([
      'Manhã',
      'Tarde',
    ]);
    for (const opcoes of [['Só uma'], ['A', 'a'], ['A', ' '], Array.from({ length: 9 }, String)]) {
      expect(codeOf(() => questionOptions(TipoPergunta.MULTIPLA, opcoes)).code).toBe(
        'INVALID_OPTIONS',
      );
    }
  });

  it('os demais tipos não levam opção', () => {
    expect(questionOptions(TipoPergunta.TEXTO_CURTO)).toEqual([]);
    expect(codeOf(() => questionOptions(TipoPergunta.DATA, ['A', 'B'])).code).toBe(
      'INVALID_OPTIONS',
    );
  });
});

describe('respostas da inscrição', () => {
  it('aceita cada tipo e devolve só o que foi respondido, limpo', () => {
    expect(
      checkAnswers(TODAS, {
        curta: '  Pandeiro ',
        longa: '',
        unica: 'Tarde',
        varias: ['Tamborim', 'Surdo'],
        data: '2026-02-28',
        simnao: false,
      }),
    ).toEqual({
      curta: 'Pandeiro',
      unica: 'Tarde',
      varias: ['Surdo', 'Tamborim'],
      data: '2026-02-28',
      simnao: false,
    });
  });

  it('recusa resposta a pergunta que o formulário não pede', () => {
    const refused = codeOf(() => checkAnswers([CURTA], { curta: 'x', outra: 'y' }));
    expect(refused).toEqual({
      code: 'QUESTION_NOT_ASKED',
      message: expect.any(String) as unknown,
      details: { perguntas: ['outra'] },
    });
  });

  it('pede as obrigatórias, e texto vazio ou nulo conta como sem resposta', () => {
    for (const respostas of [{}, { curta: '   ' }, { curta: null }]) {
      expect(codeOf(() => checkAnswers(TODAS, respostas))).toMatchObject({
        code: 'MISSING_ANSWERS',
        details: { perguntas: ['curta'] },
      });
    }
  });

  it('recusa valor fora do tipo da pergunta', () => {
    const casos: [AskedQuestion, unknown][] = [
      [CURTA, 'x'.repeat(201)],
      [LONGA, 'x'.repeat(2001)],
      [LONGA, 10],
      [UNICA, 'Noite'],
      [UNICA, ['Tarde']],
      [VARIAS, ['Surdo', 'Surdo']],
      [VARIAS, ['Agogô']],
      [VARIAS, 'Surdo'],
      [DATA, '2026-02-30'],
      [DATA, '28/02/2026'],
      [SIM_NAO, 'sim'],
    ];
    for (const [pergunta, valor] of casos) {
      expect(
        codeOf(() => checkAnswers([pergunta], { [pergunta.id]: valor })),
        `${pergunta.id}: ${JSON.stringify(valor)}`,
      ).toMatchObject({ code: 'INVALID_ANSWER', details: { perguntaId: pergunta.id } });
    }
  });
});
