import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditTrailService } from '../audit/audit-trail.service.js';
import type { Actor } from '../accounts/accounts.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { AutorTipo } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { blankToNull, situationChange } from './instrument-situation.js';
import type {
  ChangeInstrumentSituationDto,
  CreateInstrumentDto,
  InstrumentResponse,
  SavedInstrumentResponse,
  UpdateInstrumentDto,
} from './instruments.dto.js';

const CURRENT_DOCUMENT = {
  documentos: {
    select: { enviadoEm: true },
    orderBy: [{ enviadoEm: 'desc' }, { id: 'desc' }],
    take: 1,
  },
} satisfies Prisma.InstrumentoInclude;

type InstrumentRow = Prisma.InstrumentoGetPayload<{ include: typeof CURRENT_DOCUMENT }>;

const FIELDS = [
  'tipo',
  'nome',
  'codigo',
  'numeroInstrumento',
  'orgaoConcedente',
  'numeroProcesso',
  'valorGlobal',
  'dataCelebracao',
  'vigenciaInicio',
  'vigenciaFim',
] as const;

type Validated = Pick<
  InstrumentResponse,
  'valorGlobal' | 'dataCelebracao' | 'vigenciaInicio' | 'vigenciaFim'
>;

export function toDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(`Data inexistente: ${value}.`);
  }
  return date;
}

function toResponse(row: InstrumentRow): InstrumentResponse {
  return {
    id: row.id,
    versao: row.versao,
    tipo: row.tipo,
    nome: row.nome,
    codigo: row.codigo,
    numeroInstrumento: row.numeroInstrumento,
    orgaoConcedente: row.orgaoConcedente,
    numeroProcesso: row.numeroProcesso,
    valorGlobal: row.valorGlobal.toFixed(2),
    dataCelebracao: row.dataCelebracao.toISOString().slice(0, 10),
    vigenciaInicio: row.vigenciaInicio.toISOString().slice(0, 10),
    vigenciaFim: row.vigenciaFim.toISOString().slice(0, 10),
    situacao: row.situacao,
    situacaoObservacao: row.situacaoObservacao,
    situacaoPrevisao: row.situacaoPrevisao?.toISOString().slice(0, 10) ?? null,
    situacaoDesde: row.situacaoDesde.toISOString(),
    ativo: row.ativo,
    documentoFormalEm: row.documentos[0]?.enviadoEm.toISOString() ?? null,
  };
}

function snapshot(response: InstrumentResponse): Prisma.InputJsonObject {
  return Object.fromEntries(FIELDS.map((field) => [field, response[field]]));
}

function validate(values: Validated): void {
  [values.dataCelebracao, values.vigenciaInicio, values.vigenciaFim].forEach(toDate);
  if (Number(values.valorGlobal) <= 0) {
    throw new BadRequestException('O valor global deve ser maior que zero.');
  }
  if (values.vigenciaFim < values.vigenciaInicio) {
    throw new BadRequestException('O fim da vigência não pode ser anterior ao início.');
  }
}

@Injectable()
export class InstrumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(ativo?: boolean): Promise<InstrumentResponse[]> {
    const rows = await this.prisma.instrumento.findMany({
      where: ativo === undefined ? {} : { ativo },
      orderBy: [{ vigenciaInicio: 'desc' }, { criadoEm: 'desc' }],
      include: CURRENT_DOCUMENT,
    });
    return rows.map(toResponse);
  }

  async get(id: string): Promise<InstrumentResponse> {
    const row = await this.prisma.instrumento.findUnique({
      where: { id },
      include: CURRENT_DOCUMENT,
    });
    if (!row) throw new NotFoundException('Instrumento não encontrado.');
    return toResponse(row);
  }

  async create(data: CreateInstrumentDto, actor: Actor): Promise<SavedInstrumentResponse> {
    validate(data);
    const codigo = blankToNull(data.codigo);
    return this.uniqueCode(() =>
      this.prisma.$transaction(async (tx) => {
        await this.assertCodeFree(tx, codigo);
        const row = await tx.instrumento.create({
          data: {
            tipo: data.tipo,
            nome: blankToNull(data.nome),
            codigo,
            numeroInstrumento: blankToNull(data.numeroInstrumento),
            orgaoConcedente: data.orgaoConcedente,
            numeroProcesso: data.numeroProcesso,
            valorGlobal: new Prisma.Decimal(data.valorGlobal),
            dataCelebracao: toDate(data.dataCelebracao),
            vigenciaInicio: toDate(data.vigenciaInicio),
            vigenciaFim: toDate(data.vigenciaFim),
          },
          include: CURRENT_DOCUMENT,
        });
        const instrumento = toResponse(row);
        await this.audit.record(
          {
            autorTipo: AutorTipo.USUARIO,
            usuarioId: actor.usuarioId,
            acao: 'INSTRUMENT_CREATED',
            entidade: 'instrumento',
            entidadeId: row.id,
            depois: snapshot(instrumento),
            correlationId: actor.correlationId,
          },
          tx,
        );
        return { instrumento, numeroProcessoRepetido: await this.processUsedElsewhere(tx, row) };
      }),
    );
  }

  async update(
    id: string,
    { versao, ...changes }: UpdateInstrumentDto,
    actor: Actor,
  ): Promise<SavedInstrumentResponse> {
    return this.uniqueCode(() =>
      this.prisma.$transaction(async (tx) => {
        const current = await tx.instrumento.findUnique({
          where: { id },
          include: CURRENT_DOCUMENT,
        });
        if (!current) throw new NotFoundException('Instrumento não encontrado.');
        if (current.versao !== versao) throw this.versionConflict();

        const before = toResponse(current);
        const merged = { ...before, ...changes };
        validate(merged);
        const normalized = {
          ...merged,
          nome: blankToNull(merged.nome),
          codigo: blankToNull(merged.codigo),
          numeroInstrumento: blankToNull(merged.numeroInstrumento),
          valorGlobal: new Prisma.Decimal(merged.valorGlobal).toFixed(2),
        };
        if (FIELDS.every((field) => normalized[field] === before[field])) {
          return {
            instrumento: before,
            numeroProcessoRepetido: await this.processUsedElsewhere(tx, current),
          };
        }
        if (normalized.codigo !== before.codigo) {
          await this.assertCodeFree(tx, normalized.codigo, id);
        }

        const updated = await tx.instrumento.updateMany({
          where: { id, versao },
          data: {
            tipo: merged.tipo,
            nome: normalized.nome,
            codigo: normalized.codigo,
            numeroInstrumento: normalized.numeroInstrumento,
            orgaoConcedente: merged.orgaoConcedente,
            numeroProcesso: merged.numeroProcesso,
            valorGlobal: new Prisma.Decimal(merged.valorGlobal),
            dataCelebracao: toDate(merged.dataCelebracao),
            vigenciaInicio: toDate(merged.vigenciaInicio),
            vigenciaFim: toDate(merged.vigenciaFim),
            versao: { increment: 1 },
          },
        });
        if (updated.count === 0) throw this.versionConflict();

        const row = await tx.instrumento.findUniqueOrThrow({
          where: { id },
          include: CURRENT_DOCUMENT,
        });
        const instrumento = toResponse(row);
        const changed = FIELDS.filter((field) => before[field] !== instrumento[field]);
        await this.audit.record(
          {
            autorTipo: AutorTipo.USUARIO,
            usuarioId: actor.usuarioId,
            acao: 'INSTRUMENT_UPDATED',
            entidade: 'instrumento',
            entidadeId: id,
            antes: Object.fromEntries(changed.map((field) => [field, before[field]])),
            depois: Object.fromEntries(changed.map((field) => [field, instrumento[field]])),
            correlationId: actor.correlationId,
          },
          tx,
        );
        return { instrumento, numeroProcessoRepetido: await this.processUsedElsewhere(tx, row) };
      }),
    );
  }

  async changeSituation(
    id: string,
    { versao, ...input }: ChangeInstrumentSituationDto,
    actor: Actor,
  ): Promise<InstrumentResponse> {
    if (input.previsao) toDate(input.previsao);
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.instrumento.findUnique({
        where: { id },
        include: CURRENT_DOCUMENT,
      });
      if (!current) throw new NotFoundException('Instrumento não encontrado.');
      if (current.versao !== versao) throw this.versionConflict();

      const before = toResponse(current);
      const { next, changed } = situationChange(before, input);
      if (changed.length === 0) return before;

      const situacaoMudou = changed.includes('situacao');
      const updated = await tx.instrumento.updateMany({
        where: { id, versao },
        data: {
          situacao: next.situacao,
          situacaoObservacao: next.situacaoObservacao,
          situacaoPrevisao: next.situacaoPrevisao ? toDate(next.situacaoPrevisao) : null,
          ...(situacaoMudou ? { situacaoDesde: new Date() } : {}),
          versao: { increment: 1 },
        },
      });
      if (updated.count === 0) throw this.versionConflict();

      const row = await tx.instrumento.findUniqueOrThrow({
        where: { id },
        include: CURRENT_DOCUMENT,
      });
      const instrumento = toResponse(row);
      const recorded = situacaoMudou ? [...changed, 'situacaoDesde' as const] : changed;
      await this.audit.record(
        {
          autorTipo: AutorTipo.USUARIO,
          usuarioId: actor.usuarioId,
          acao: 'INSTRUMENT_SITUATION_CHANGED',
          entidade: 'instrumento',
          entidadeId: id,
          antes: Object.fromEntries(recorded.map((field) => [field, before[field]])),
          depois: Object.fromEntries(recorded.map((field) => [field, instrumento[field]])),
          correlationId: actor.correlationId,
        },
        tx,
      );
      return instrumento;
    });
  }

  private async assertCodeFree(
    tx: Prisma.TransactionClient,
    codigo: string | null,
    id: string | null = null,
  ): Promise<void> {
    if (codigo === null) return;
    const [other] = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "instrumento"
      WHERE lower("codigo") = lower(${codigo})
        AND (${id}::uuid IS NULL OR "id" <> ${id}::uuid)
      LIMIT 1`;
    if (other) throw this.codeTaken();
  }

  private async uniqueCode<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw this.codeTaken();
      }
      throw error;
    }
  }

  private codeTaken(): ConflictException {
    return new ConflictException({
      code: 'INSTRUMENT_CODE_TAKEN',
      message: 'Outro instrumento já usa este código.',
    });
  }

  private async processUsedElsewhere(
    tx: Prisma.TransactionClient,
    row: InstrumentRow,
  ): Promise<boolean> {
    const others = await tx.instrumento.count({
      where: { numeroProcesso: row.numeroProcesso, id: { not: row.id } },
    });
    return others > 0;
  }

  private versionConflict(): ConflictException {
    return new ConflictException({
      code: 'VERSION_CONFLICT',
      message: 'O instrumento foi alterado por outra pessoa. Recarregue e tente de novo.',
    });
  }
}
