import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/authenticated-user.js';
import { Profiles } from '../auth/decorators.js';
import type { ValidSession } from '../auth/session.service.js';
import { Perfil } from '../generated/prisma/enums.js';
import { INSTRUMENT_READERS } from '../instruments/instruments.controller.js';
import {
  IndicatorChoiceResponse,
  ProjectIndicatorsResponse,
  SaveIndicatorsDto,
} from './indicators.dto.js';
import { IndicatorsService } from './indicators.service.js';

@ApiTags('indicators')
@ApiBearerAuth()
@Controller()
export class IndicatorsController {
  constructor(private readonly indicators: IndicatorsService) {}

  @Get('projects/:projectId/indicators')
  @Profiles(...INSTRUMENT_READERS)
  @ApiOkResponse({ type: ProjectIndicatorsResponse })
  @ApiNotFoundResponse({ description: 'Projeto inexistente' })
  project(
    @Param('projectId', ParseUUIDPipe) projectId: string,
  ): Promise<ProjectIndicatorsResponse> {
    return this.indicators.project(projectId);
  }

  @Get('users/me/indicators')
  @Profiles(...Object.values(Perfil))
  @ApiOkResponse({ type: IndicatorChoiceResponse })
  choice(@CurrentUser() user: ValidSession): Promise<IndicatorChoiceResponse> {
    return this.indicators.choice(user.usuarioId, user.perfil);
  }

  @Put('users/me/indicators')
  @Profiles(...Object.values(Perfil))
  @ApiOkResponse({ type: IndicatorChoiceResponse })
  @ApiBadRequestResponse({ description: 'Campo inválido ou INDICATOR_NOT_AVAILABLE' })
  saveChoice(
    @Body() body: SaveIndicatorsDto,
    @CurrentUser() user: ValidSession,
  ): Promise<IndicatorChoiceResponse> {
    return this.indicators.saveChoice(user.usuarioId, user.perfil, body.indicadores);
  }
}
