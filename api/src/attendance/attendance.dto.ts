import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsISO8601,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { trimString } from '../common/trim.js';

export const MAX_MARKS_PER_BATCH = 500;

const sent = (_obj: object, value: unknown): boolean => value !== undefined && value !== null;

export class AttendanceMarkDto {
  @ApiProperty({ format: 'uuid', description: 'Gerado no aparelho; reenviar não duplica' })
  @IsUUID('all')
  id!: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Inscrição da atividade' })
  @ValidateIf(sent)
  @IsUUID('all')
  inscricaoId?: string | null;

  @ApiPropertyOptional({ minLength: 2, maxLength: 150, description: 'Quem veio sem inscrição' })
  @ValidateIf(sent)
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  nomeAvulso?: string | null;

  @ApiProperty()
  @IsBoolean()
  presente!: boolean;

  @ApiProperty({
    example: '2026-11-30T14:05:00.000-03:00',
    description: 'Hora da marcação no aparelho',
  })
  @IsISO8601({ strict: true })
  marcadoEm!: string;
}

export class SaveAttendanceDto {
  @ApiProperty({ type: [AttendanceMarkDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_MARKS_PER_BATCH)
  @ValidateNested({ each: true })
  @Type(() => AttendanceMarkDto)
  registros!: AttendanceMarkDto[];

  @ApiPropertyOptional({
    minLength: 5,
    maxLength: 500,
    description: 'Obrigatória quando a marcação é de dia posterior ao da atividade',
  })
  @ValidateIf(sent)
  @Transform(trimString)
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  justificativa?: string | null;
}

export class AttendanceAuthorResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  nome!: string;
}

export class AttendanceMarkResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: String, nullable: true })
  inscricaoId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  nome!: string | null;

  @ApiProperty({ description: 'Entrou pelo nome, sem inscrição' })
  semInscricao!: boolean;

  @ApiProperty()
  presente!: boolean;

  @ApiProperty()
  marcadoEm!: string;

  @ApiProperty({ type: AttendanceAuthorResponse })
  registradoPor!: AttendanceAuthorResponse;

  @ApiProperty()
  extemporanea!: boolean;

  @ApiProperty({ type: String, nullable: true })
  justificativa!: string | null;
}

export class AttendanceResponse {
  @ApiProperty()
  atividadeId!: string;

  @ApiProperty({ format: 'date' })
  data!: string;

  @ApiProperty()
  presentes!: number;

  @ApiProperty()
  ausentes!: number;

  @ApiProperty({ description: 'O perfil vê os nomes das pessoas' })
  nomesVisiveis!: boolean;

  @ApiProperty({
    type: [AttendanceMarkResponse],
    description: 'Vazio quando os nomes não são visíveis',
  })
  registros!: AttendanceMarkResponse[];
}
