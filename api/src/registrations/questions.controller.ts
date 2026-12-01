import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { Actor } from '../accounts/accounts.service.js';
import { ACTIVITY_EDITORS } from '../activities/activities.service.js';
import { CurrentUser } from '../auth/authenticated-user.js';
import { Profiles } from '../auth/decorators.js';
import type { ValidSession } from '../auth/session.service.js';
import { INSTRUMENT_READERS } from '../instruments/instruments.controller.js';
import {
  CreateQuestionDto,
  QuestionResponse,
  ReorderQuestionsDto,
  UpdateQuestionDto,
} from './questions.dto.js';
import { QuestionsService } from './questions.service.js';

function actorOf(user: ValidSession, res: Response): Actor {
  return { usuarioId: user.usuarioId, correlationId: String(res.locals.correlationId ?? '') };
}

@ApiTags('registrations')
@ApiBearerAuth()
@Controller('activities/:id/registration/questions')
export class QuestionsController {
  constructor(private readonly questions: QuestionsService) {}

  @Get()
  @Profiles(...INSTRUMENT_READERS)
  @ApiOkResponse({ type: [QuestionResponse] })
  @ApiNotFoundResponse({ description: 'Atividade inexistente ou REGISTRATION_NOT_OPENED' })
  list(@Param('id', ParseUUIDPipe) id: string): Promise<QuestionResponse[]> {
    return this.questions.list(id);
  }

  @Post()
  @Profiles(...ACTIVITY_EDITORS)
  @ApiCreatedResponse({ type: QuestionResponse })
  @ApiBadRequestResponse({ description: 'Campo inválido ou INVALID_OPTIONS' })
  @ApiNotFoundResponse({ description: 'Atividade inexistente ou REGISTRATION_NOT_OPENED' })
  @ApiConflictResponse({ description: 'QUESTION_LIMIT ou INSTRUMENT_INACTIVE' })
  create(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateQuestionDto,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<QuestionResponse> {
    return this.questions.create(id, body, actorOf(user, res));
  }

  @Put('order')
  @Profiles(...ACTIVITY_EDITORS)
  @ApiOkResponse({ type: [QuestionResponse] })
  @ApiBadRequestResponse({ description: 'Campo inválido ou INVALID_ORDER' })
  @ApiNotFoundResponse({ description: 'Atividade inexistente ou REGISTRATION_NOT_OPENED' })
  @ApiConflictResponse({ description: 'INSTRUMENT_INACTIVE' })
  reorder(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReorderQuestionsDto,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<QuestionResponse[]> {
    return this.questions.reorder(id, body.ids, actorOf(user, res));
  }

  @Patch(':perguntaId')
  @Profiles(...ACTIVITY_EDITORS)
  @ApiOkResponse({ type: QuestionResponse })
  @ApiBadRequestResponse({ description: 'Campo inválido ou INVALID_OPTIONS' })
  @ApiNotFoundResponse({ description: 'Atividade, pergunta ou REGISTRATION_NOT_OPENED' })
  @ApiConflictResponse({
    description: 'VERSION_CONFLICT, QUESTION_FROZEN, QUESTION_LIMIT ou INSTRUMENT_INACTIVE',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('perguntaId', ParseUUIDPipe) perguntaId: string,
    @Body() body: UpdateQuestionDto,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<QuestionResponse> {
    return this.questions.update(id, perguntaId, body, actorOf(user, res));
  }

  @Delete(':perguntaId')
  @Profiles(...ACTIVITY_EDITORS)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ description: 'Atividade, pergunta ou REGISTRATION_NOT_OPENED' })
  @ApiConflictResponse({ description: 'QUESTION_FROZEN ou INSTRUMENT_INACTIVE' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('perguntaId', ParseUUIDPipe) perguntaId: string,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    return this.questions.remove(id, perguntaId, actorOf(user, res));
  }
}
