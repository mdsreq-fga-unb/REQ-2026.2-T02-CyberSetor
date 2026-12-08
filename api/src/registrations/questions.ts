import { TipoPergunta } from '../generated/prisma/enums.js';
import { invalid } from './enrollment.js';

export const MAX_ACTIVE_QUESTIONS = 10;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 8;
export const MAX_SHORT_ANSWER = 200;
export const MAX_LONG_ANSWER = 2000;

const ISO_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const WITH_OPTIONS: readonly TipoPergunta[] = [TipoPergunta.ESCOLHA_UNICA, TipoPergunta.MULTIPLA];

export function hasOptions(tipo: TipoPergunta): boolean {
  return WITH_OPTIONS.includes(tipo);
}

export type AnswerValue = string | string[] | boolean;
export type Answers = Record<string, AnswerValue>;

export interface AskedQuestion {
  id: string;
  tipo: TipoPergunta;
  obrigatoria: boolean;
  opcoes: string[];
}

/** Escolha leva de 2 a 8 opções sem repetir; os demais tipos não levam opção. */
export function questionOptions(tipo: TipoPergunta, opcoes: readonly string[] = []): string[] {
  const cleaned = opcoes.map((opcao) => opcao.trim());
  if (!hasOptions(tipo)) {
    if (cleaned.length > 0) {
      throw invalid('INVALID_OPTIONS', 'Só as perguntas de escolha levam opções.');
    }
    return [];
  }
  const distinct = new Set(cleaned.map((opcao) => opcao.toLocaleLowerCase('pt-BR')));
  if (
    cleaned.length < MIN_OPTIONS ||
    cleaned.length > MAX_OPTIONS ||
    cleaned.some((opcao) => opcao.length === 0) ||
    distinct.size !== cleaned.length
  ) {
    throw invalid(
      'INVALID_OPTIONS',
      `Informe de ${MIN_OPTIONS} a ${MAX_OPTIONS} opções preenchidas e sem repetir.`,
    );
  }
  return cleaned;
}

function isEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '') ||
    (Array.isArray(value) && value.length === 0)
  );
}

function existingDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  return new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
}

function answerOf(question: AskedQuestion, value: unknown): AnswerValue | null {
  switch (question.tipo) {
    case TipoPergunta.TEXTO_CURTO:
    case TipoPergunta.TEXTO_LONGO: {
      const max = question.tipo === TipoPergunta.TEXTO_CURTO ? MAX_SHORT_ANSWER : MAX_LONG_ANSWER;
      if (typeof value !== 'string') return null;
      const text = value.trim();
      return text.length <= max ? text : null;
    }
    case TipoPergunta.ESCOLHA_UNICA:
      return typeof value === 'string' && question.opcoes.includes(value) ? value : null;
    case TipoPergunta.MULTIPLA: {
      if (!Array.isArray(value)) return null;
      const chosen = value as unknown[];
      const valid =
        chosen.every((item) => typeof item === 'string' && question.opcoes.includes(item)) &&
        new Set(chosen).size === chosen.length;
      return valid ? question.opcoes.filter((opcao) => chosen.includes(opcao)) : null;
    }
    case TipoPergunta.DATA:
      return typeof value === 'string' && existingDate(value) ? value : null;
    case TipoPergunta.SIM_NAO:
      return typeof value === 'boolean' ? value : null;
  }
}

/**
 * Confere as respostas contra as perguntas ativas da atividade e devolve só as respondidas, já
 * limpas. Resposta a pergunta que não está no formulário é recusada, como os campos não pedidos.
 */
export function checkAnswers(
  questions: readonly AskedQuestion[],
  respostas: Record<string, unknown> = {},
): Answers {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const notAsked = Object.keys(respostas).filter((id) => !byId.has(id));
  if (notAsked.length > 0) {
    throw invalid(
      'QUESTION_NOT_ASKED',
      'O formulário recebeu respostas a perguntas que não pede.',
      {
        perguntas: notAsked,
      },
    );
  }

  const answers: Answers = {};
  const missing: string[] = [];
  for (const question of questions) {
    const value = respostas[question.id];
    if (isEmpty(value)) {
      if (question.obrigatoria) missing.push(question.id);
      continue;
    }
    const answer = answerOf(question, value);
    if (answer === null) {
      throw invalid('INVALID_ANSWER', 'Confira a resposta desta pergunta.', {
        perguntaId: question.id,
      });
    }
    answers[question.id] = answer;
  }
  if (missing.length > 0) {
    throw invalid('MISSING_ANSWERS', 'Responda as perguntas obrigatórias.', {
      perguntas: missing,
    });
  }
  return answers;
}
