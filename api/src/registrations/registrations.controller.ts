import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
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
import { Perfil } from '../generated/prisma/enums.js';
import { INSTRUMENT_READERS } from '../instruments/instruments.controller.js';
import {
  AssistedRegistrationResponse,
  CreateAssistedRegistrationDto,
  OpenRegistrationDto,
  RegistrationResponse,
  UpdateRegistrationDto,
} from './registrations.dto.js';
import { AssistedRegistrationsService } from './assisted-registrations.service.js';
import { RegistrationsService } from './registrations.service.js';

function actorOf(user: ValidSession, res: Response): Actor {
  return { usuarioId: user.usuarioId, correlationId: String(res.locals.correlationId ?? '') };
}

@ApiTags('registrations')
@ApiBearerAuth()
@Controller('activities/:id/registration')
export class RegistrationsController {
  constructor(
    private readonly registrations: RegistrationsService,
    private readonly assisted: AssistedRegistrationsService,
  ) {}

  @Get()
  @Profiles(...INSTRUMENT_READERS)
  @ApiOkResponse({ type: RegistrationResponse })
  @ApiNotFoundResponse({ description: 'Atividade inexistente ou REGISTRATION_NOT_OPENED' })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<RegistrationResponse> {
    return this.registrations.get(id);
  }

  @Post()
  @Profiles(...ACTIVITY_EDITORS)
  @ApiCreatedResponse({ type: RegistrationResponse })
  @ApiBadRequestResponse({
    description: 'Campo fora da lista permitida ou DUPLICATE_KEY_NOT_ASKED',
  })
  @ApiConflictResponse({ description: 'REGISTRATION_ALREADY_OPENED ou INSTRUMENT_INACTIVE' })
  open(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: OpenRegistrationDto,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RegistrationResponse> {
    return this.registrations.open(id, body, actorOf(user, res));
  }

  @Patch()
  @Profiles(...ACTIVITY_EDITORS)
  @ApiOkResponse({ type: RegistrationResponse })
  @ApiBadRequestResponse({
    description: 'Campo fora da lista permitida ou DUPLICATE_KEY_NOT_ASKED',
  })
  @ApiConflictResponse({ description: 'VERSION_CONFLICT ou INSTRUMENT_INACTIVE' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateRegistrationDto,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<RegistrationResponse> {
    return this.registrations.update(id, body, actorOf(user, res));
  }

  /** Inscrição presencial assistida: Núcleo Pedagógico e Gestão (RF13, RNF04). */
  @Post('assisted')
  @Profiles(Perfil.NUCLEO_PEDAGOGICO, Perfil.PRESIDENCIA_GESTAO)
  @ApiCreatedResponse({ type: AssistedRegistrationResponse })
  @ApiBadRequestResponse({
    description:
      'MISSING_FIELDS, INVALID_BIRTH_DATE, GUARDIAN_REQUIRED, INVALID_CPF, NOTICE_OUTDATED',
  })
  @ApiConflictResponse({ description: 'ALREADY_REGISTERED ou REGISTRATION_CLOSED' })
  createAssisted(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateAssistedRegistrationDto,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AssistedRegistrationResponse> {
    // Reaproveitar um cadastro lê dado pessoal pelo id: a ficha completa é só do Núcleo.
    if (body.reaproveitarParticipanteId && user.perfil !== Perfil.NUCLEO_PEDAGOGICO) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Seu perfil não reaproveita cadastro de participante.',
      });
    }
    return this.assisted.create(id, body, actorOf(user, res));
  }
}
