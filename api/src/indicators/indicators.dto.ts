import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn } from 'class-validator';
import { INDICATORS, type Indicator } from './indicators.js';

export class SaveIndicatorsDto {
  @ApiProperty({ enum: INDICATORS, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(INDICATORS.length)
  @ArrayUnique()
  @IsIn(INDICATORS, { each: true })
  indicadores!: Indicator[];
}

export class IndicatorChoiceResponse {
  @ApiProperty({ enum: INDICATORS, isArray: true })
  indicadores!: Indicator[];

  @ApiProperty({ enum: INDICATORS, isArray: true, description: 'Os que o perfil pode ver' })
  disponiveis!: Indicator[];

  @ApiProperty({ description: 'Sem escolha gravada: vale o padrão do perfil' })
  padrao!: boolean;
}

export class ActivityParticipationResponse {
  @ApiProperty()
  atividadeId!: string;

  @ApiProperty()
  titulo!: string;

  @ApiProperty({ format: 'date' })
  data!: string;

  @ApiProperty()
  modalidade!: string;

  @ApiProperty()
  chamadaFeita!: boolean;

  @ApiProperty()
  presentes!: number;

  @ApiProperty({ description: 'Inscrições confirmadas' })
  confirmadas!: number;

  @ApiProperty({
    description: 'Presentes sem inscrição, registrados pelo nome; já somados em presentes',
  })
  avulsos!: number;
}

export class ModalityParticipationResponse {
  @ApiProperty()
  modalidadeId!: string;

  @ApiProperty()
  nome!: string;

  @ApiProperty({ description: 'Atividades realizadas' })
  atividades!: number;

  @ApiProperty({ description: 'Pessoas distintas que participaram' })
  pessoas!: number;
}

export class GoalsBySituationResponse {
  @ApiProperty()
  rascunho!: number;

  @ApiProperty()
  PENDENTE!: number;

  @ApiProperty()
  EM_ANDAMENTO!: number;

  @ApiProperty()
  CONCLUIDA!: number;
}

export class GoalEvidenceResponse {
  @ApiProperty()
  metaId!: string;

  @ApiProperty({ example: '1.2' })
  numero!: string;

  @ApiProperty()
  objetivo!: string;

  @ApiProperty()
  comprovacoes!: number;
}

export class ProjectIndicatorsResponse {
  @ApiProperty()
  projetoId!: string;

  @ApiProperty()
  geradoEm!: string;

  @ApiProperty({ type: [ActivityParticipationResponse], description: 'Atividades realizadas' })
  participacaoPorAtividade!: ActivityParticipationResponse[];

  @ApiProperty({ type: [ModalityParticipationResponse] })
  participacaoPorModalidade!: ModalityParticipationResponse[];

  @ApiProperty({ type: GoalsBySituationResponse, description: 'Folhas: etapas e metas sem etapas' })
  metasPorSituacao!: GoalsBySituationResponse;

  @ApiProperty({ type: [GoalEvidenceResponse], description: 'Folhas, pela ordem do plano' })
  comprovacoesPorMeta!: GoalEvidenceResponse[];

  @ApiProperty({ description: 'Atividades com inscrição aberta e no prazo' })
  inscricoesAbertas!: number;
}
