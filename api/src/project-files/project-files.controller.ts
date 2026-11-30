import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnsupportedMediaTypeResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/authenticated-user.js';
import { Profiles } from '../auth/decorators.js';
import type { ValidSession } from '../auth/session.service.js';
import { PastaArquivo } from '../generated/prisma/enums.js';
import { MAX_PROJECT_FILE_BYTES } from './file-type.js';
import { PROJECT_FILE_PROFILES } from './folder-access.js';
import {
  ListProjectFilesQuery,
  OpenProjectFileResponse,
  ProjectFileResponse,
  RemoveProjectFileDto,
  UploadProjectFileDto,
} from './project-files.dto.js';
import {
  type ProjectFileActor,
  ProjectFilesService,
  type UploadedProjectFile,
} from './project-files.service.js';

function actorOf(user: ValidSession, res: Response): ProjectFileActor {
  return {
    usuarioId: user.usuarioId,
    perfil: user.perfil,
    correlationId: String(res.locals.correlationId ?? ''),
  };
}

/** Arquivos do projeto por pasta; ligados a metas, são a comprovação delas. */
@ApiTags('project-files')
@ApiBearerAuth()
@Controller()
@Profiles(...PROJECT_FILE_PROFILES)
export class ProjectFilesController {
  constructor(private readonly files: ProjectFilesService) {}

  @Post('projects/:projectId/files')
  @UseInterceptors(
    FileInterceptor('arquivo', { limits: { fileSize: MAX_PROJECT_FILE_BYTES, files: 1 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['arquivo', 'pasta', 'dataReferencia', 'descricao'],
      properties: {
        arquivo: { type: 'string', format: 'binary', description: 'PDF, DOCX, JPG ou PNG' },
        pasta: { type: 'string', enum: Object.values(PastaArquivo) },
        dataReferencia: { type: 'string', format: 'date' },
        descricao: { type: 'string', maxLength: 500 },
        metaIds: { type: 'array', items: { type: 'string', format: 'uuid' } },
        atividadeId: { type: 'string', format: 'uuid' },
      },
    },
  })
  @ApiCreatedResponse({ type: ProjectFileResponse })
  @ApiBadRequestResponse({
    description:
      'FILE_REQUIRED, INVALID_REFERENCE_DATE, GOAL_NOT_IN_PROJECT ou ACTIVITY_NOT_IN_PROJECT',
  })
  @ApiForbiddenResponse({ description: 'FOLDER_FORBIDDEN' })
  @ApiNotFoundResponse({ description: 'Projeto inexistente' })
  @ApiConflictResponse({ description: 'INSTRUMENT_INACTIVE' })
  @ApiPayloadTooLargeResponse({ description: 'Acima de 20 MB' })
  @ApiUnsupportedMediaTypeResponse({ description: 'INVALID_FILE_TYPE' })
  upload(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() body: UploadProjectFileDto,
    @UploadedFile() file: UploadedProjectFile | undefined,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ProjectFileResponse> {
    return this.files.upload(projectId, body, file, actorOf(user, res));
  }

  @Get('projects/:projectId/files')
  @ApiOkResponse({
    type: [ProjectFileResponse],
    description: 'Ativos, da data de referência mais recente para a mais antiga',
  })
  @ApiNotFoundResponse({ description: 'Projeto inexistente' })
  list(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() query: ListProjectFilesQuery,
    @CurrentUser() user: ValidSession,
  ): Promise<ProjectFileResponse[]> {
    return this.files.list(projectId, query, user.perfil);
  }

  @Get('project-files/:id/download')
  @ApiOkResponse({ type: OpenProjectFileResponse })
  @ApiNotFoundResponse({ description: 'Inexistente, removido ou de pasta sem acesso' })
  download(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ValidSession,
    @Req() req: Request,
  ): Promise<OpenProjectFileResponse> {
    return this.files.open(id, user.perfil, `${req.protocol}://${req.get('host')}`);
  }

  @Post('project-files/:id/removal')
  @HttpCode(200)
  @ApiOkResponse({ type: ProjectFileResponse, description: 'O arquivo removido' })
  @ApiForbiddenResponse({ description: 'FOLDER_FORBIDDEN' })
  @ApiNotFoundResponse({ description: 'Inexistente ou já removido' })
  @ApiConflictResponse({ description: 'INSTRUMENT_INACTIVE' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RemoveProjectFileDto,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ProjectFileResponse> {
    return this.files.remove(id, body, actorOf(user, res));
  }
}
