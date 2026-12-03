import { ApiProperty } from '@nestjs/swagger';

export class MissingEvidenceResponse {
  @ApiProperty()
  metaId!: string;

  @ApiProperty()
  metaOrdem!: number;

  @ApiProperty({ description: 'Número da folha: "1" para meta, "1.2" para etapa' })
  numero!: string;

  @ApiProperty()
  metaObjetivo!: string;

  @ApiProperty({ description: 'Atividade realizada mais recente da meta' })
  atividadeId!: string;

  @ApiProperty()
  atividadeTitulo!: string;

  @ApiProperty({ format: 'date' })
  atividadeData!: string;
}

export class WaitingRegistrationsResponse {
  @ApiProperty()
  atividadeId!: string;

  @ApiProperty()
  atividadeTitulo!: string;

  @ApiProperty({ format: 'date' })
  atividadeData!: string;

  @ApiProperty({ description: 'Inscrições aguardando confirmação' })
  aguardando!: number;

  @ApiProperty({ type: Number, nullable: true })
  vagas!: number | null;

  @ApiProperty()
  confirmadas!: number;
}

export class ProjectOverviewResponse {
  @ApiProperty({
    type: [MissingEvidenceResponse],
    description:
      'Metas com atividade já realizada e sem arquivo ativo da data dela em diante; fora as concluídas e em rascunho',
  })
  comprovacoesFaltando!: MissingEvidenceResponse[];

  @ApiProperty({
    type: [WaitingRegistrationsResponse],
    description: 'Atividades com ao menos uma inscrição aguardando confirmação',
  })
  inscricoesAguardando!: WaitingRegistrationsResponse[];
}
