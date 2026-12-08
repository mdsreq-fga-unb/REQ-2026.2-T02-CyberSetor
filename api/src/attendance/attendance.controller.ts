import { Body, Controller, Get, Param, ParseUUIDPipe, Put, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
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
import { ItemVisibilidade } from '../generated/prisma/enums.js';
import { INSTRUMENT_READERS } from '../instruments/instruments.controller.js';
import { VisibilityService } from '../visibility/visibility.service.js';
import { AttendanceResponse, SaveAttendanceDto } from './attendance.dto.js';
import { AttendanceService } from './attendance.service.js';

function actorOf(user: ValidSession, res: Response): Actor {
  return { usuarioId: user.usuarioId, correlationId: String(res.locals.correlationId ?? '') };
}

@ApiTags('attendance')
@ApiBearerAuth()
@Controller('activities/:id/attendance')
export class AttendanceController {
  constructor(
    private readonly attendance: AttendanceService,
    private readonly visibility: VisibilityService,
  ) {}

  @Get()
  @Profiles(...INSTRUMENT_READERS)
  @ApiOkResponse({ type: AttendanceResponse })
  @ApiNotFoundResponse({ description: 'Atividade inexistente' })
  async get(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ValidSession,
  ): Promise<AttendanceResponse> {
    return this.attendance.get(id, await this.namesVisible(user));
  }

  @Put()
  @Profiles(...ACTIVITY_EDITORS)
  @ApiOkResponse({ type: AttendanceResponse })
  @ApiBadRequestResponse({
    description:
      'Campo inválido, ATTENDANCE_PERSON_REQUIRED, INVALID_REGISTRATION, MARKED_IN_FUTURE, MARKED_BEFORE_ACTIVITY ou JUSTIFICATION_REQUIRED',
  })
  @ApiNotFoundResponse({ description: 'Atividade inexistente' })
  @ApiConflictResponse({ description: 'ATTENDANCE_ID_CONFLICT ou INSTRUMENT_INACTIVE' })
  async save(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SaveAttendanceDto,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AttendanceResponse> {
    return this.attendance.save(id, body, actorOf(user, res), await this.namesVisible(user));
  }

  private namesVisible(user: ValidSession): Promise<boolean> {
    return this.visibility.allows(user.perfil, ItemVisibilidade.NOMES_PESSOAS);
  }
}
