import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  ValidateNested,
} from 'class-validator';
import { ItemVisibilidade, Perfil } from '../generated/prisma/enums.js';
import { CONFIGURABLE_PROFILES } from './visibility.js';

const MAX_CHANGES = CONFIGURABLE_PROFILES.length * Object.keys(ItemVisibilidade).length;

export class VisibilityChangeDto {
  @ApiProperty({ enum: CONFIGURABLE_PROFILES })
  @IsEnum(Perfil)
  perfil!: Perfil;

  @ApiProperty({ enum: ItemVisibilidade })
  @IsEnum(ItemVisibilidade)
  item!: ItemVisibilidade;

  @ApiProperty()
  @IsBoolean()
  permitido!: boolean;
}

export class UpdateVisibilityDto {
  @ApiProperty({ type: [VisibilityChangeDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_CHANGES)
  @ValidateNested({ each: true })
  @Type(() => VisibilityChangeDto)
  alteracoes!: VisibilityChangeDto[];
}

export class VisibilityItemResponse {
  @ApiProperty({ enum: ItemVisibilidade })
  item!: ItemVisibilidade;

  @ApiProperty()
  rotulo!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'boolean' },
    example: {
      PRESIDENCIA_GESTAO: true,
      NUCLEO_PEDAGOGICO: true,
      ADMINISTRATIVO_FINANCEIRO: false,
      CAPTACAO: false,
    },
  })
  permitido!: Record<string, boolean>;
}

export class VisibilityResponse {
  @ApiProperty({ enum: CONFIGURABLE_PROFILES, isArray: true })
  perfis!: Perfil[];

  @ApiProperty({ type: [VisibilityItemResponse] })
  itens!: VisibilityItemResponse[];
}
