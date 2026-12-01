import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { trimString } from '../common/trim.js';
import { PastaArquivo } from '../generated/prisma/enums.js';

const ISO_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** No multipart, as metas vêm em campo repetido ou separadas por vírgula. */
function idList({ value }: TransformFnParams): unknown {
  const raw: unknown = value;
  const items = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : raw;
  if (!Array.isArray(items)) return items;
  return items
    .flatMap((item: unknown) => (typeof item === 'string' ? item.split(',') : [item]))
    .map((item: unknown) => (typeof item === 'string' ? item.trim() : item))
    .filter((item: unknown) => item !== '');
}

export class UploadProjectFileDto {
  @ApiProperty({ enum: PastaArquivo })
  @IsEnum(PastaArquivo)
  pasta!: PastaArquivo;

  @ApiProperty({ format: 'date', description: 'Data a que o arquivo se refere' })
  @Matches(ISO_DATE, { message: 'dataReferencia deve estar no formato AAAA-MM-DD' })
  dataReferencia!: string;

  @ApiProperty({ maxLength: 500 })
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  descricao!: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Metas do projeto que o arquivo comprova; campo repetido ou separado por vírgula',
  })
  @IsOptional()
  @Transform(idList)
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  metaIds?: string[];

  @ApiPropertyOptional({ description: 'Atividade do projeto a que o arquivo se refere' })
  @IsOptional()
  @Transform(trimString)
  @IsUUID()
  atividadeId?: string;
}

export class ListProjectFilesQuery {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  metaId?: string;

  @ApiPropertyOptional({ enum: PastaArquivo })
  @IsOptional()
  @IsEnum(PastaArquivo)
  pasta?: PastaArquivo;
}

export class RemoveProjectFileDto {
  @ApiProperty({ minLength: 5, maxLength: 500, description: 'Motivo da remoção, para a trilha' })
  @Transform(trimString)
  @IsString()
  @Length(5, 500)
  justificativa!: string;
}

export class ProjectFileGoalResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  ordem!: number;

  @ApiProperty()
  objetivo!: string;
}

export class ProjectFileActivityResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  titulo!: string;
}

export class ProjectFileAuthorResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  nome!: string;
}

export class ProjectFileResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  projetoId!: string;

  @ApiProperty({ enum: PastaArquivo })
  pasta!: PastaArquivo;

  @ApiProperty({ type: [ProjectFileGoalResponse] })
  metas!: ProjectFileGoalResponse[];

  @ApiProperty({ type: ProjectFileActivityResponse, nullable: true })
  atividade!: ProjectFileActivityResponse | null;

  @ApiProperty({ format: 'date' })
  dataReferencia!: string;

  @ApiProperty()
  descricao!: string;

  @ApiProperty()
  nomeArquivo!: string;

  @ApiProperty()
  tipoConteudo!: string;

  @ApiProperty({ description: 'Bytes' })
  tamanho!: number;

  @ApiProperty({ type: ProjectFileAuthorResponse })
  enviadoPor!: ProjectFileAuthorResponse;

  @ApiProperty()
  enviadoEm!: Date;
}

export class OpenProjectFileResponse extends ProjectFileResponse {
  @ApiProperty({ description: 'Link de curta duração para baixar o arquivo' })
  url!: string;

  @ApiProperty()
  expiraEm!: Date;
}
