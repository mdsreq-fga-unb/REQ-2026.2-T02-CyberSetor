import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Actor } from '../accounts/accounts.service.js';
import { AuditTrailService } from '../audit/audit-trail.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { AutorTipo } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { invalid } from './enrollment.js';
import {
  checkAnswers,
  hasOptions,
  MAX_ACTIVE_QUESTIONS,
  questionOptions,
  type Answers,
  type AnswerValue,
} from './questions.js';
import type {
  CreateQuestionDto,
  PublicQuestionResponse,
  QuestionResponse,
  RegistrationAnswerResponse,
  UpdateQuestionDto,
} from './questions.dto.js';
import { lockRegistration } from './waitlist.js';

type QuestionRow = Prisma.PerguntaInscricaoGetPayload<object>;

const FIELDS = ['tipo', 'texto', 'finalidade', 'obrigatoria', 'opcoes', 'ativa'] as const;
type Field = (typeof FIELDS)[number];

function toResponse(row: QuestionRow): QuestionResponse {
  return {
    id: row.id,
    atividadeId: row.atividadeId,
    versao: row.versao,
    ordem: row.ordem,
    tipo: row.tipo,
    texto: row.texto,
    finalidade: row.finalidade,
    obrigatoria: row.obrigatoria,
    opcoes: [...row.opcoes],
    ativa: row.ativa,
    congelada: row.congelada,
  };
}

export function toPublicQuestion(row: QuestionRow): PublicQuestionResponse {
  return {
    id: row.id,
    tipo: row.tipo,
    texto: row.texto,
    finalidade: row.finalidade,
    obrigatoria: row.obrigatoria,
    opcoes: [...row.opcoes],
  };
}

export function activeQuestions(
  client: Prisma.TransactionClient,
  atividadeId: string,
): Promise<QuestionRow[]> {
  return client.perguntaInscricao.findMany({
    where: { atividadeId, ativa: true },
    orderBy: { ordem: 'asc' },
  });
}

/**
 * Confere as respostas contra as perguntas ativas, dentro da transação que travou a configuração,
 * e congela as perguntas respondidas: a partir daí elas só podem ser desativadas.
 */
export async function answerQuestions(
  tx: Prisma.TransactionClient,
  atividadeId: string,
  respostas: Record<string, unknown> | undefined,
): Promise<Answers> {
  const answers = checkAnswers(await activeQuestions(tx, atividadeId), respostas);
  const answered = Object.keys(answers);
  if (answered.length > 0) {
    await tx.perguntaInscricao.updateMany({
      where: { id: { in: answered }, congelada: false },
      data: { congelada: true },
    });
  }
  return answers;
}

/** Respostas de uma inscrição pela ordem das perguntas, com o texto de cada uma. */
export function answersOf(
  questions: readonly QuestionRow[],
  stored: Prisma.JsonValue,
): RegistrationAnswerResponse[] {
  const values =
    stored && typeof stored === 'object' && !Array.isArray(stored)
      ? (stored as Record<string, unknown>)
      : {};
  return questions
    .filter((question) => values[question.id] !== undefined)
    .map((question) => ({
      perguntaId: question.id,
      texto: question.texto,
      tipo: question.tipo,
      valor: values[question.id] as AnswerValue,
    }));
}

function same(field: Field, left: QuestionResponse, right: QuestionResponse): boolean {
  return JSON.stringify(left[field]) === JSON.stringify(right[field]);
}

/** Perguntas próprias da inscrição de uma atividade (RF47). */
@Injectable()
export class QuestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(atividadeId: string): Promise<QuestionResponse[]> {
    const opened = await this.prisma.configuracaoInscricao.count({ where: { atividadeId } });
    if (opened === 0) await this.notOpenedOrMissing(atividadeId);
    const rows = await this.prisma.perguntaInscricao.findMany({
      where: { atividadeId },
      orderBy: { ordem: 'asc' },
    });
    return rows.map(toResponse);
  }

  async create(
    atividadeId: string,
    data: CreateQuestionDto,
    actor: Actor,
  ): Promise<QuestionResponse> {
    const opcoes = questionOptions(data.tipo, data.opcoes);
    return this.prisma.$transaction(async (tx) => {
      await this.lockEditable(tx, atividadeId);
      await this.assertBelowLimit(tx, atividadeId);
      const last = await tx.perguntaInscricao.aggregate({
        where: { atividadeId },
        _max: { ordem: true },
      });
      const row = await tx.perguntaInscricao.create({
        data: {
          atividadeId,
          ordem: (last._max.ordem ?? 0) + 1,
          tipo: data.tipo,
          texto: data.texto,
          finalidade: data.finalidade,
          obrigatoria: data.obrigatoria ?? false,
          opcoes,
        },
      });
      const pergunta = toResponse(row);
      await this.audit.record(
        {
          autorTipo: AutorTipo.USUARIO,
          usuarioId: actor.usuarioId,
          acao: 'REGISTRATION_QUESTION_CREATED',
          entidade: 'pergunta_inscricao',
          entidadeId: row.id,
          depois: {
            atividadeId,
            ordem: pergunta.ordem,
            ...Object.fromEntries(FIELDS.map((field) => [field, pergunta[field]])),
          },
          correlationId: actor.correlationId,
        },
        tx,
      );
      return pergunta;
    });
  }

  async update(
    atividadeId: string,
    perguntaId: string,
    { versao, ...changes }: UpdateQuestionDto,
    actor: Actor,
  ): Promise<QuestionResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockEditable(tx, atividadeId);
      const current = await this.find(tx, atividadeId, perguntaId);
      if (current.versao !== versao) throw this.versionConflict();

      const before = toResponse(current);
      const tipo = changes.tipo ?? before.tipo;
      const next: QuestionResponse = {
        ...before,
        tipo,
        texto: changes.texto ?? before.texto,
        finalidade: changes.finalidade ?? before.finalidade,
        obrigatoria: changes.obrigatoria ?? before.obrigatoria,
        opcoes:
          changes.opcoes !== undefined || changes.tipo !== undefined
            ? questionOptions(tipo, changes.opcoes ?? (hasOptions(tipo) ? before.opcoes : []))
            : before.opcoes,
        ativa: changes.ativa ?? before.ativa,
      };
      const changed = FIELDS.filter((field) => !same(field, before, next));
      if (changed.length === 0) return before;
      if (before.congelada && changed.some((field) => field !== 'ativa')) {
        throw new ConflictException({
          code: 'QUESTION_FROZEN',
          message: 'Esta pergunta já recebeu respostas e só pode ser desativada.',
        });
      }
      if (next.ativa && !before.ativa) await this.assertBelowLimit(tx, atividadeId);

      const updated = await tx.perguntaInscricao.updateMany({
        where: { id: perguntaId, versao },
        data: {
          tipo: next.tipo,
          texto: next.texto,
          finalidade: next.finalidade,
          obrigatoria: next.obrigatoria,
          opcoes: next.opcoes,
          ativa: next.ativa,
          versao: { increment: 1 },
        },
      });
      if (updated.count === 0) throw this.versionConflict();

      const pergunta = toResponse(
        await tx.perguntaInscricao.findUniqueOrThrow({ where: { id: perguntaId } }),
      );
      await this.audit.record(
        {
          autorTipo: AutorTipo.USUARIO,
          usuarioId: actor.usuarioId,
          acao: 'REGISTRATION_QUESTION_UPDATED',
          entidade: 'pergunta_inscricao',
          entidadeId: perguntaId,
          antes: Object.fromEntries(changed.map((field) => [field, before[field]])),
          depois: Object.fromEntries(changed.map((field) => [field, pergunta[field]])),
          correlationId: actor.correlationId,
        },
        tx,
      );
      return pergunta;
    });
  }

  async remove(atividadeId: string, perguntaId: string, actor: Actor): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.lockEditable(tx, atividadeId);
      const current = await this.find(tx, atividadeId, perguntaId);
      if (current.congelada) {
        throw new ConflictException({
          code: 'QUESTION_FROZEN',
          message: 'Esta pergunta já recebeu respostas. Desative em vez de excluir.',
        });
      }
      await tx.perguntaInscricao.delete({ where: { id: perguntaId } });
      await tx.perguntaInscricao.updateMany({
        where: { atividadeId, ordem: { gt: current.ordem } },
        data: { ordem: { decrement: 1 } },
      });
      await this.audit.record(
        {
          autorTipo: AutorTipo.USUARIO,
          usuarioId: actor.usuarioId,
          acao: 'REGISTRATION_QUESTION_DELETED',
          entidade: 'pergunta_inscricao',
          entidadeId: perguntaId,
          antes: { atividadeId, ordem: current.ordem, texto: current.texto },
          correlationId: actor.correlationId,
        },
        tx,
      );
    });
  }

  async reorder(atividadeId: string, ids: string[], actor: Actor): Promise<QuestionResponse[]> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockEditable(tx, atividadeId);
      const rows = await tx.perguntaInscricao.findMany({
        where: { atividadeId },
        orderBy: { ordem: 'asc' },
      });
      const known = new Set(rows.map((row) => row.id));
      if (ids.length !== rows.length || ids.some((id) => !known.has(id))) {
        throw invalid('INVALID_ORDER', 'Envie todas as perguntas da atividade, cada uma uma vez.');
      }
      const antes = rows.map((row) => row.id);
      if (antes.every((id, index) => ids[index] === id)) return rows.map(toResponse);

      for (const [index, id] of ids.entries()) {
        await tx.perguntaInscricao.update({ where: { id }, data: { ordem: index + 1 } });
      }
      await this.audit.record(
        {
          autorTipo: AutorTipo.USUARIO,
          usuarioId: actor.usuarioId,
          acao: 'REGISTRATION_QUESTIONS_REORDERED',
          entidade: 'configuracao_inscricao',
          entidadeId: atividadeId,
          antes: { ordem: antes },
          depois: { ordem: ids },
          correlationId: actor.correlationId,
        },
        tx,
      );
      const reordered = await tx.perguntaInscricao.findMany({
        where: { atividadeId },
        orderBy: { ordem: 'asc' },
      });
      return reordered.map(toResponse);
    });
  }

  /** Instrumento inativo não muda o formulário; a trava serializa com os envios. */
  private async lockEditable(tx: Prisma.TransactionClient, atividadeId: string): Promise<void> {
    const atividade = await tx.atividade.findUnique({
      where: { id: atividadeId },
      select: { projeto: { select: { instrumento: { select: { ativo: true } } } } },
    });
    if (!atividade) throw new NotFoundException('Atividade não encontrada.');
    if (!atividade.projeto.instrumento.ativo) {
      throw new ConflictException({
        code: 'INSTRUMENT_INACTIVE',
        message: 'O instrumento está inativo e não altera inscrições.',
      });
    }
    if (!(await lockRegistration(tx, atividadeId))) throw this.notOpened();
  }

  private async assertBelowLimit(tx: Prisma.TransactionClient, atividadeId: string) {
    const ativas = await tx.perguntaInscricao.count({ where: { atividadeId, ativa: true } });
    if (ativas >= MAX_ACTIVE_QUESTIONS) {
      throw new ConflictException({
        code: 'QUESTION_LIMIT',
        message: `A inscrição já tem ${MAX_ACTIVE_QUESTIONS} perguntas ativas. Desative uma para incluir outra.`,
      });
    }
  }

  private async find(
    tx: Prisma.TransactionClient,
    atividadeId: string,
    perguntaId: string,
  ): Promise<QuestionRow> {
    const row = await tx.perguntaInscricao.findFirst({ where: { id: perguntaId, atividadeId } });
    if (!row) throw new NotFoundException('Pergunta não encontrada.');
    return row;
  }

  private async notOpenedOrMissing(atividadeId: string): Promise<never> {
    const count = await this.prisma.atividade.count({ where: { id: atividadeId } });
    if (count === 0) throw new NotFoundException('Atividade não encontrada.');
    throw this.notOpened();
  }

  private notOpened(): NotFoundException {
    return new NotFoundException({
      code: 'REGISTRATION_NOT_OPENED',
      message: 'A inscrição desta atividade ainda não foi aberta.',
    });
  }

  private versionConflict(): ConflictException {
    return new ConflictException({
      code: 'VERSION_CONFLICT',
      message: 'A pergunta foi alterada por outra pessoa. Recarregue e tente de novo.',
    });
  }
}
