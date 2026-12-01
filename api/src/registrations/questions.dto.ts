import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { trimString } from '../common/trim.js';
import { TipoPergunta } from '../generated/prisma/enums.js';
import { MAX_OPTIONS } from './questions.js';

const MAX_TEXT = 200;
const MAX_PURPOSE = 300;
const MAX_OPTION = 100;

const sent = (_obj: object, value: unknown): boolean => value !== undefined;

export class CreateQuestionDto {
  @ApiProperty({ enum: TipoPergunta })
  @IsEnum(TipoPergunta)
  tipo!: TipoPergunta;

  @ApiProperty({ minLength: 3, maxLength: MAX_TEXT, example: 'Qual instrumento você toca?' })
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(MAX_TEXT)
  texto!: string;

  @ApiProperty({
    minLength: 3,
    maxLength: MAX_PURPOSE,
    description: 'Para que a resposta serve; aparece para quem responde',
    example: 'Para montar as turmas por instrumento.',
  })
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(MAX_PURPOSE)
  finalidade!: string;

  @ApiPropertyOptional({ default: false })
  @ValidateIf(sent)
  @IsBoolean()
  obrigatoria?: boolean;

  @ApiPropertyOptional({
    type: [String],
    description: `Só nas perguntas de escolha: de 2 a ${MAX_OPTIONS}, sem repetir`,
  })
  @ValidateIf(sent)
  @IsArray()
  @ArrayMaxSize(MAX_OPTIONS)
  @IsString({ each: true })
  @MaxLength(MAX_OPTION, { each: true })
  opcoes?: string[];
}

export class UpdateQuestionDto {
  @ApiProperty({ description: 'Versão lida; edição sobre versão antiga é recusada com 409' })
  @IsInt()
  @Min(1)
  versao!: number;

  @ApiPropertyOptional({ enum: TipoPergunta })
  @ValidateIf(sent)
  @IsEnum(TipoPergunta)
  tipo?: TipoPergunta;

  @ApiPropertyOptional({ minLength: 3, maxLength: MAX_TEXT })
  @ValidateIf(sent)
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(MAX_TEXT)
  texto?: string;

  @ApiPropertyOptional({ minLength: 3, maxLength: MAX_PURPOSE })
  @ValidateIf(sent)
  @Transform(trimString)
  @IsString()
  @MinLength(3)
  @MaxLength(MAX_PURPOSE)
  finalidade?: string;

  @ApiPropertyOptional()
  @ValidateIf(sent)
  @IsBoolean()
  obrigatoria?: boolean;

  @ApiPropertyOptional({ type: [String] })
  @ValidateIf(sent)
  @IsArray()
  @ArrayMaxSize(MAX_OPTIONS)
  @IsString({ each: true })
  @MaxLength(MAX_OPTION, { each: true })
  opcoes?: string[];

  @ApiPropertyOptional({ description: 'false desativa; a pergunta congelada só muda isto' })
  @ValidateIf(sent)
  @IsBoolean()
  ativa?: boolean;
}

export class ReorderQuestionsDto {
  @ApiProperty({ type: [String], description: 'Todas as perguntas da atividade, na nova ordem' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  ids!: string[];
}

export class PublicQuestionResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: TipoPergunta })
  tipo!: TipoPergunta;

  @ApiProperty()
  texto!: string;

  @ApiProperty({ description: 'Para que a resposta serve' })
  finalidade!: string;

  @ApiProperty()
  obrigatoria!: boolean;

  @ApiProperty({ type: [String] })
  opcoes!: string[];
}

export class QuestionResponse extends PublicQuestionResponse {
  @ApiProperty()
  atividadeId!: string;

  @ApiProperty()
  versao!: number;

  @ApiProperty()
  ordem!: number;

  @ApiProperty()
  ativa!: boolean;

  @ApiProperty({ description: 'Já recebeu resposta: só pode ser desativada' })
  congelada!: boolean;
}

export class RegistrationAnswerResponse {
  @ApiProperty()
  perguntaId!: string;

  @ApiProperty()
  texto!: string;

  @ApiProperty({ enum: TipoPergunta })
  tipo!: TipoPergunta;

  @ApiProperty({
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }, { type: 'boolean' }],
  })
  valor!: string | string[] | boolean;
}
