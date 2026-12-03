import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Actor } from '../accounts/accounts.service.js';
import { AuditTrailService } from '../audit/audit-trail.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { AutorTipo, SituacaoInscricao } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { markTiming, planMarks, type MarkTiming } from './attendance-rules.js';
import type { AttendanceResponse, SaveAttendanceDto } from './attendance.dto.js';

const WITH_PEOPLE = {
  inscricao: { select: { participante: { select: { nome: true } } } },
  registradoPor: { select: { id: true, pessoa: { select: { nome: true } } } },
} satisfies Prisma.PresencaInclude;

type MarkRow = Prisma.PresencaGetPayload<{ include: typeof WITH_PEOPLE }>;

interface Mark {
  id: string;
  inscricaoId: string | null;
  nomeAvulso: string | null;
  presente: boolean;
  marcadoEm: Date;
  timing: MarkTiming;
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function badRequest(code: string, message: string, details?: object): BadRequestException {
  return new BadRequestException({ code, message, ...(details ? { details } : {}) });
}

function toResponse(
  atividade: { id: string; data: Date },
  rows: readonly MarkRow[],
  nomesVisiveis: boolean,
): AttendanceResponse {
  const presentes = rows.filter((row) => row.presente).length;
  const registros = nomesVisiveis
    ? rows
        .map((row) => ({
          id: row.id,
          inscricaoId: row.inscricaoId,
          nome: row.inscricao?.participante.nome ?? row.nomeAvulso,
          semInscricao: row.inscricaoId === null,
          presente: row.presente,
          marcadoEm: row.marcadoEm.toISOString(),
          registradoPor: { id: row.registradoPor.id, nome: row.registradoPor.pessoa.nome },
          extemporanea: row.extemporanea,
          justificativa: row.justificativa,
        }))
        .sort(
          (a, b) =>
            Number(a.semInscricao) - Number(b.semInscricao) ||
            (a.nome ?? '').localeCompare(b.nome ?? '', 'pt-BR'),
        )
    : [];
  return {
    atividadeId: atividade.id,
    data: isoDate(atividade.data),
    presentes,
    ausentes: rows.length - presentes,
    nomesVisiveis,
    registros,
  };
}

/** Chamada da atividade (HU-09a, RF16 a RF19): lote idempotente, que serve ao envio sem conexão. */
@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async get(atividadeId: string, nomesVisiveis: boolean): Promise<AttendanceResponse> {
    const atividade = await this.prisma.atividade.findUnique({
      where: { id: atividadeId },
      select: { id: true, data: true },
    });
    if (!atividade) throw new NotFoundException('Atividade não encontrada.');
    return toResponse(atividade, await this.rows(this.prisma, atividadeId), nomesVisiveis);
  }

  async save(
    atividadeId: string,
    data: SaveAttendanceDto,
    actor: Actor,
    nomesVisiveis: boolean,
  ): Promise<AttendanceResponse> {
    const now = new Date();
    try {
      return await this.saveBatch(atividadeId, data, actor, nomesVisiveis, now);
    } catch (error) {
      // Dois aparelhos com o mesmo id em atividades diferentes: o segundo insert perde a corrida.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw this.idConflict();
      }
      throw error;
    }
  }

  private idConflict(): ConflictException {
    return new ConflictException({
      code: 'ATTENDANCE_ID_CONFLICT',
      message:
        'Uma marcação do aparelho já foi usada para outra pessoa ou atividade. Recarregue a chamada.',
    });
  }

  private async saveBatch(
    atividadeId: string,
    data: SaveAttendanceDto,
    actor: Actor,
    nomesVisiveis: boolean,
    now: Date,
  ): Promise<AttendanceResponse> {
    return this.prisma.$transaction(async (tx) => {
      const atividade = await tx.atividade.findUnique({
        where: { id: atividadeId },
        select: {
          id: true,
          data: true,
          projeto: { select: { instrumento: { select: { ativo: true } } } },
        },
      });
      if (!atividade) throw new NotFoundException('Atividade não encontrada.');
      if (!atividade.projeto.instrumento.ativo) {
        throw new ConflictException({
          code: 'INSTRUMENT_INACTIVE',
          message: 'O instrumento está inativo e não recebe chamada.',
        });
      }
      // Dois lotes da mesma atividade não se cruzam: o segundo vê o que o primeiro gravou.
      await tx.$queryRaw`SELECT id FROM atividade WHERE id = ${atividadeId}::uuid FOR UPDATE`;

      const marks = this.validated(isoDate(atividade.data), data, now);
      const justificativa = data.justificativa ?? null;

      const stored = await tx.presenca.findMany({
        where: {
          OR: [
            { id: { in: marks.map((mark) => mark.id) } },
            {
              atividadeId,
              inscricaoId: {
                in: marks.flatMap((mark) => (mark.inscricaoId ? [mark.inscricaoId] : [])),
              },
            },
          ],
        },
        select: {
          id: true,
          atividadeId: true,
          inscricaoId: true,
          nomeAvulso: true,
          marcadoEm: true,
        },
      });
      const plans = planMarks(stored, marks);
      const conflict = plans.find((plan) => plan.kind === 'conflict');
      if (conflict || stored.some((row) => row.atividadeId !== atividadeId)) {
        throw this.idConflict();
      }
      // Marcação já gravada e reenviada não depende de a inscrição seguir ativa.
      await this.assertRegistrations(
        tx,
        atividadeId,
        plans.filter((plan) => plan.kind !== 'ignore').map((plan) => plan.mark),
      );

      const counts = { criadas: 0, atualizadas: 0, ignoradas: 0, extemporaneas: 0 };
      for (const plan of plans) {
        const { mark } = plan;
        const late = mark.timing === 'LATE';
        const values = {
          presente: mark.presente,
          marcadoEm: mark.marcadoEm,
          registradoPorId: actor.usuarioId,
          extemporanea: late,
          justificativa: late ? justificativa : null,
        };
        if (plan.kind === 'create') {
          await tx.presenca.create({
            data: {
              id: mark.id,
              atividadeId,
              inscricaoId: mark.inscricaoId,
              nomeAvulso: mark.nomeAvulso,
              ...values,
            },
          });
          counts.criadas += 1;
        } else if (plan.kind === 'update') {
          await tx.presenca.update({ where: { id: plan.id }, data: values });
          counts.atualizadas += 1;
        } else {
          counts.ignoradas += 1;
          continue;
        }
        if (late) counts.extemporaneas += 1;
      }

      if (counts.criadas + counts.atualizadas > 0) {
        await this.audit.record(
          {
            autorTipo: AutorTipo.USUARIO,
            usuarioId: actor.usuarioId,
            acao: 'ATTENDANCE_RECORDED',
            entidade: 'atividade',
            entidadeId: atividadeId,
            depois: { ...counts, justificada: counts.extemporaneas > 0 },
            correlationId: actor.correlationId,
          },
          tx,
        );
      }
      return toResponse(atividade, await this.rows(tx, atividadeId), nomesVisiveis);
    });
  }

  private validated(atividadeData: string, data: SaveAttendanceDto, now: Date): Mark[] {
    const marks = data.registros.map((registro): Mark => {
      const inscricaoId = registro.inscricaoId ?? null;
      const nomeAvulso = registro.nomeAvulso ?? null;
      if ((inscricaoId === null) === (nomeAvulso === null)) {
        throw badRequest(
          'ATTENDANCE_PERSON_REQUIRED',
          'Cada marcação leva a inscrição ou o nome de quem veio sem inscrição, não os dois.',
          { id: registro.id },
        );
      }
      const marcadoEm = new Date(registro.marcadoEm);
      return {
        id: registro.id,
        inscricaoId,
        nomeAvulso,
        presente: registro.presente,
        marcadoEm,
        timing: markTiming(atividadeData, marcadoEm, now),
      };
    });

    if (marks.some((mark) => mark.timing === 'IN_FUTURE')) {
      throw badRequest(
        'MARKED_IN_FUTURE',
        'A hora da marcação está à frente da hora atual. Confira o relógio do aparelho.',
      );
    }
    if (marks.some((mark) => mark.timing === 'BEFORE_ACTIVITY')) {
      throw badRequest(
        'MARKED_BEFORE_ACTIVITY',
        'A chamada só pode ser feita a partir do dia da atividade.',
      );
    }
    if (marks.some((mark) => mark.timing === 'LATE') && !data.justificativa) {
      throw badRequest(
        'JUSTIFICATION_REQUIRED',
        'A chamada está sendo lançada depois do dia da atividade. Informe a justificativa.',
      );
    }
    return marks;
  }

  private async assertRegistrations(
    tx: Prisma.TransactionClient,
    atividadeId: string,
    marks: readonly Mark[],
  ): Promise<void> {
    const wanted = [
      ...new Set(marks.flatMap((mark) => (mark.inscricaoId ? [mark.inscricaoId] : []))),
    ];
    if (wanted.length === 0) return;
    const found = await tx.inscricao.findMany({
      where: {
        id: { in: wanted },
        atividadeId,
        situacao: { not: SituacaoInscricao.CANCELADA },
      },
      select: { id: true },
    });
    const valid = new Set(found.map((row) => row.id));
    const invalid = wanted.filter((id) => !valid.has(id));
    if (invalid.length > 0) {
      throw badRequest(
        'INVALID_REGISTRATION',
        'A chamada recebeu inscrição que não é desta atividade ou que foi cancelada.',
        { inscricoes: invalid },
      );
    }
  }

  private rows(client: Prisma.TransactionClient, atividadeId: string): Promise<MarkRow[]> {
    return client.presenca.findMany({ where: { atividadeId }, include: WITH_PEOPLE });
  }
}
