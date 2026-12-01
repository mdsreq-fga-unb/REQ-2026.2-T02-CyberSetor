import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import type { Actor } from '../accounts/accounts.service.js';
import { AuditTrailService } from '../audit/audit-trail.service.js';
import type { EnvironmentVariables } from '../config/env.validation.js';
import type { Prisma } from '../generated/prisma/client.js';
import { AutorTipo, type Perfil } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FILE_STORAGE, type FileStorage } from '../storage/file-storage.js';
import { detectProjectFileType, projectFileName, type ProjectFileType } from './file-type.js';
import { canSeeFolder, canWriteFolder, visibleFolders } from './folder-access.js';
import type {
  ListProjectFilesQuery,
  OpenProjectFileResponse,
  ProjectFileResponse,
  RemoveProjectFileDto,
  UploadProjectFileDto,
} from './project-files.dto.js';

const FILE_SELECT = {
  id: true,
  projetoId: true,
  pasta: true,
  dataReferencia: true,
  descricao: true,
  chave: true,
  nomeArquivo: true,
  tipoConteudo: true,
  tamanho: true,
  sha256: true,
  enviadoEm: true,
  removidoEm: true,
  enviadoPor: { select: { id: true, pessoa: { select: { nome: true } } } },
  atividade: { select: { id: true, titulo: true } },
  metas: {
    select: { meta: { select: { id: true, ordem: true, objetivo: true } } },
    orderBy: { meta: { ordem: 'asc' } },
  },
} satisfies Prisma.ArquivoProjetoSelect;

type FileRow = Prisma.ArquivoProjetoGetPayload<{ select: typeof FILE_SELECT }>;

const LATEST_FIRST = [
  { dataReferencia: 'desc' },
  { enviadoEm: 'desc' },
  { id: 'desc' },
] satisfies Prisma.ArquivoProjetoOrderByWithRelationInput[];

export interface UploadedProjectFile {
  originalname: string;
  buffer: Buffer;
  size: number;
}

export interface ProjectFileActor extends Actor {
  perfil: Perfil;
}

function toResponse(row: FileRow): ProjectFileResponse {
  return {
    id: row.id,
    projetoId: row.projetoId,
    pasta: row.pasta,
    metas: row.metas.map(({ meta }) => meta),
    atividade: row.atividade,
    dataReferencia: row.dataReferencia.toISOString().slice(0, 10),
    descricao: row.descricao,
    nomeArquivo: row.nomeArquivo,
    tipoConteudo: row.tipoConteudo,
    tamanho: row.tamanho,
    enviadoPor: { id: row.enviadoPor.id, nome: row.enviadoPor.pessoa.nome },
    enviadoEm: row.enviadoEm,
  };
}

function trail(row: FileRow): Prisma.InputJsonObject {
  return {
    projetoId: row.projetoId,
    pasta: row.pasta,
    nomeArquivo: row.nomeArquivo,
    tamanho: row.tamanho,
    sha256: row.sha256,
    dataReferencia: row.dataReferencia.toISOString().slice(0, 10),
    metaIds: row.metas.map(({ meta }) => meta.id),
    atividadeId: row.atividade?.id ?? null,
  };
}

function isRealDate(isoDay: string): boolean {
  const date = new Date(`${isoDay}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === isoDay;
}

function folderForbidden(): ForbiddenException {
  return new ForbiddenException({
    code: 'FOLDER_FORBIDDEN',
    message: 'Seu perfil não tem acesso a esta pasta do projeto.',
  });
}

function fileNotFound(): NotFoundException {
  return new NotFoundException('Arquivo não encontrado.');
}

@Injectable()
export class ProjectFilesService {
  private readonly urlTtlSeconds: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.urlTtlSeconds = config.get('DOCUMENT_URL_TTL_SECONDS', { infer: true });
  }

  async upload(
    projetoId: string,
    data: UploadProjectFileDto,
    file: UploadedProjectFile | undefined,
    actor: ProjectFileActor,
  ): Promise<ProjectFileResponse> {
    if (!file || file.size === 0) {
      throw new BadRequestException({
        code: 'FILE_REQUIRED',
        message: 'Escolha o arquivo.',
      });
    }
    if (!isRealDate(data.dataReferencia)) {
      throw new BadRequestException({
        code: 'INVALID_REFERENCE_DATE',
        message: 'Confira a data de referência.',
      });
    }
    if (!canWriteFolder(actor.perfil, data.pasta)) throw folderForbidden();
    await this.assertProjectEditable(this.prisma, projetoId);
    const metaIds = [...new Set(data.metaIds ?? [])];
    await this.assertReferences(this.prisma, projetoId, metaIds, data.atividadeId ?? null);
    const type = detectProjectFileType(file.buffer);
    if (!type) {
      throw new UnsupportedMediaTypeException({
        code: 'INVALID_FILE_TYPE',
        message: 'O arquivo precisa ser PDF, DOCX, JPG ou PNG.',
      });
    }

    const chave = `projetos/${projetoId}/${randomUUID()}.${type.extension}`;
    const sha256 = createHash('sha256').update(file.buffer).digest('hex');
    await this.storage.put(chave, file.buffer, type.contentType);
    try {
      return await this.record(projetoId, data, metaIds, chave, file, type, sha256, actor);
    } catch (error) {
      // Sem o registro, o arquivo fica órfão no armazenamento; a falha da remoção não esconde a original.
      await this.storage.delete(chave).catch(() => undefined);
      throw error;
    }
  }

  private record(
    projetoId: string,
    data: UploadProjectFileDto,
    metaIds: string[],
    chave: string,
    file: UploadedProjectFile,
    type: ProjectFileType,
    sha256: string,
    actor: ProjectFileActor,
  ): Promise<ProjectFileResponse> {
    return this.prisma.$transaction(async (tx) => {
      await this.assertProjectEditable(tx, projetoId);
      await this.assertReferences(tx, projetoId, metaIds, data.atividadeId ?? null);
      const row = await tx.arquivoProjeto.create({
        data: {
          projetoId,
          pasta: data.pasta,
          atividadeId: data.atividadeId ?? null,
          dataReferencia: new Date(`${data.dataReferencia}T00:00:00.000Z`),
          descricao: data.descricao,
          chave,
          nomeArquivo: projectFileName(file.originalname, type),
          tipoConteudo: type.contentType,
          tamanho: file.size,
          sha256,
          enviadoPorId: actor.usuarioId,
          metas: { create: metaIds.map((metaId) => ({ metaId })) },
        },
        select: FILE_SELECT,
      });
      await this.audit.record(
        {
          autorTipo: AutorTipo.USUARIO,
          usuarioId: actor.usuarioId,
          acao: 'PROJECT_FILE_UPLOADED',
          entidade: 'arquivo_projeto',
          entidadeId: row.id,
          depois: trail(row),
          correlationId: actor.correlationId,
        },
        tx,
      );
      return toResponse(row);
    });
  }

  async list(
    projetoId: string,
    query: ListProjectFilesQuery,
    perfil: Perfil,
  ): Promise<ProjectFileResponse[]> {
    const exists = await this.prisma.projeto.count({ where: { id: projetoId } });
    if (exists === 0) throw new NotFoundException('Projeto não encontrado.');
    const pastas = visibleFolders(perfil).filter((pasta) => !query.pasta || pasta === query.pasta);
    const rows = await this.prisma.arquivoProjeto.findMany({
      where: {
        projetoId,
        removidoEm: null,
        pasta: { in: pastas },
        ...(query.metaId ? { metas: { some: { metaId: query.metaId } } } : {}),
      },
      select: FILE_SELECT,
      orderBy: LATEST_FIRST,
    });
    return rows.map(toResponse);
  }

  async open(id: string, perfil: Perfil, baseUrl: string): Promise<OpenProjectFileResponse> {
    const row = await this.prisma.arquivoProjeto.findUnique({ where: { id }, select: FILE_SELECT });
    if (!row || row.removidoEm || !canSeeFolder(perfil, row.pasta)) throw fileNotFound();
    const url = await this.storage.signedUrl(
      { key: row.chave, fileName: row.nomeArquivo, contentType: row.tipoConteudo },
      this.urlTtlSeconds,
      baseUrl,
    );
    return {
      ...toResponse(row),
      url,
      expiraEm: new Date(Date.now() + this.urlTtlSeconds * 1000),
    };
  }

  async remove(
    id: string,
    { justificativa }: RemoveProjectFileDto,
    actor: ProjectFileActor,
  ): Promise<ProjectFileResponse> {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.arquivoProjeto.findUnique({ where: { id }, select: FILE_SELECT });
      if (!row || row.removidoEm || !canSeeFolder(actor.perfil, row.pasta)) throw fileNotFound();
      if (!canWriteFolder(actor.perfil, row.pasta)) throw folderForbidden();
      await this.assertProjectEditable(tx, row.projetoId);
      const removed = await tx.arquivoProjeto.updateMany({
        where: { id, removidoEm: null },
        data: {
          removidoEm: new Date(),
          removidoPorId: actor.usuarioId,
          remocaoJustificativa: justificativa,
        },
      });
      if (removed.count === 0) throw fileNotFound();
      await this.audit.record(
        {
          autorTipo: AutorTipo.USUARIO,
          usuarioId: actor.usuarioId,
          acao: 'PROJECT_FILE_REMOVED',
          entidade: 'arquivo_projeto',
          entidadeId: id,
          antes: trail(row),
          depois: { removido: true, justificativa },
          correlationId: actor.correlationId,
        },
        tx,
      );
      return toResponse(row);
    });
  }

  private async assertProjectEditable(
    client: Prisma.TransactionClient | PrismaService,
    projetoId: string,
  ): Promise<void> {
    const projeto = await client.projeto.findUnique({
      where: { id: projetoId },
      select: { instrumento: { select: { ativo: true } } },
    });
    if (!projeto) throw new NotFoundException('Projeto não encontrado.');
    if (!projeto.instrumento.ativo) {
      throw new ConflictException({
        code: 'INSTRUMENT_INACTIVE',
        message: 'O instrumento está inativo e não recebe nem altera arquivos.',
      });
    }
  }

  private async assertReferences(
    client: Prisma.TransactionClient | PrismaService,
    projetoId: string,
    metaIds: string[],
    atividadeId: string | null,
  ): Promise<void> {
    if (metaIds.length > 0) {
      const found = await client.meta.count({ where: { id: { in: metaIds }, projetoId } });
      if (found !== metaIds.length) {
        throw new BadRequestException({
          code: 'GOAL_NOT_IN_PROJECT',
          message: 'Escolha as metas entre as deste projeto.',
        });
      }
    }
    if (atividadeId) {
      const found = await client.atividade.count({ where: { id: atividadeId, projetoId } });
      if (found === 0) {
        throw new BadRequestException({
          code: 'ACTIVITY_NOT_IN_PROJECT',
          message: 'Escolha a atividade entre as deste projeto.',
        });
      }
    }
  }
}
