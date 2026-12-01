import { z } from 'zod';
import type { PerguntaPublica } from '@/types/perguntas';
import { answerKey, answersOf, answersRule, type AnswerDrafts } from './question-fields';

const pergunta = (id: string, tipo: PerguntaPublica['tipo'], obrigatoria = false) => ({
  id,
  tipo,
  texto: id,
  finalidade: 'Para a turma',
  obrigatoria,
  opcoes: [],
});

const PERGUNTAS: PerguntaPublica[] = [
  pergunta('aaaa-1', 'TEXTO_CURTO', true),
  pergunta('bbbb-2', 'TEXTO_LONGO'),
  pergunta('cccc-3', 'DATA'),
  pergunta('dddd-4', 'SIM_NAO'),
];

function issuesOf(respostas: AnswerDrafts) {
  const schema = z.object({ respostas: z.record(z.string(), z.any()) });
  const result = schema.superRefine(answersRule(PERGUNTAS)).safeParse({ respostas });
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((issue) => [issue.path[1], issue.message]));
}

describe('respostas das perguntas proprias', () => {
  it('a chave do campo nao tem hifen', () => {
    expect(answerKey('aaaa-1')).toBe('qaaaa1');
  });

  it('cobra a obrigatoria, o tamanho do texto e a data que existe', () => {
    expect(
      issuesOf({
        qaaaa1: '   ',
        qbbbb2: 'x'.repeat(2001),
        qcccc3: '2026-02-30',
      }),
    ).toEqual({
      qaaaa1: 'Responda a esta pergunta.',
      qbbbb2: 'Use no máximo 2.000 caracteres.',
      qcccc3: 'Informe uma data que existe.',
    });
    expect(issuesOf({ qaaaa1: 'P', qcccc3: '2026-02-28', qdddd4: false })).toEqual({});
  });

  it('envia so as respondidas, sem espacos, e sim ou nao como booleano', () => {
    expect(
      answersOf(PERGUNTAS, { qaaaa1: ' M ', qbbbb2: '', qcccc3: '2026-02-28', qdddd4: false }),
    ).toEqual({ 'aaaa-1': 'M', 'cccc-3': '2026-02-28', 'dddd-4': false });
    expect(answersOf(PERGUNTAS, { qdddd4: null })).toBeUndefined();
    expect(answersOf(undefined, { qaaaa1: 'M' })).toBeUndefined();
  });
});
