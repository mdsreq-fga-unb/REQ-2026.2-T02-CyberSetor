import { Body, Controller, Get, Put, Res } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../auth/authenticated-user.js';
import { Profiles } from '../auth/decorators.js';
import type { ValidSession } from '../auth/session.service.js';
import { Perfil } from '../generated/prisma/enums.js';
import { UpdateVisibilityDto, VisibilityResponse } from './visibility.dto.js';
import { VisibilityService } from './visibility.service.js';

@ApiTags('visibility')
@ApiBearerAuth()
@Controller('visibility')
export class VisibilityController {
  constructor(private readonly visibility: VisibilityService) {}

  @Get()
  @Profiles(...Object.values(Perfil))
  @ApiOkResponse({ type: VisibilityResponse })
  table(): Promise<VisibilityResponse> {
    return this.visibility.table();
  }

  @Put()
  @Profiles(Perfil.PRESIDENCIA_GESTAO)
  @ApiOkResponse({ type: VisibilityResponse })
  @ApiBadRequestResponse({ description: 'Campo inválido ou PROFILE_NOT_CONFIGURABLE' })
  update(
    @Body() body: UpdateVisibilityDto,
    @CurrentUser() user: ValidSession,
    @Res({ passthrough: true }) res: Response,
  ): Promise<VisibilityResponse> {
    return this.visibility.update(body, {
      usuarioId: user.usuarioId,
      correlationId: String(res.locals.correlationId ?? ''),
    });
  }
}
