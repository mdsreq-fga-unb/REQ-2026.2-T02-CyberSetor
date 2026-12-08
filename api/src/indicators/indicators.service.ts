import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Perfil } from '../generated/prisma/enums.js';
import { SituacaoInscricao } from '../generated/prisma/enums.js';
import { draftFields } from '../goals/goal-completion.js';
import { todayInBrasilia } from '../goals/goal-deadline.js';
import { compareGoalNumber, goalNumber } from '../goals/goal-steps.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { storedWithinDeadline } from '../registrations/deadline.js';
import {
  availableIndicators,
  defaultIndicators,
  goalsBySituation,
  INDICATORS,
  participationByModality,
  type Indicator,
} from './indicators.js';
import type { IndicatorChoiceResponse, ProjectIndicatorsResponse } from './indicators.dto.js';

function isoDate(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

function known(values: readonly string[]): Indicator[] {
  return values.filter((value): value is Indicator =>
    (INDICATORS as readonly string[]).includes(value),
  );
}

/** Indicadores do projeto calculados do que já está registrado; nenhum valor financeiro. */
@Injectable()
export class IndicatorsService {
  constructor(private readonly prisma: PrismaService) {}

  async project(projetoId: string): Promise<ProjectIndicatorsResponse> {
    const project = await this.prisma.projeto.findUnique({
      where: { id: projetoId },
      select: { id: true },
    });
    if (!project) throw new NotFoundException('Projeto não encontrado.');
    const today = todayInBrasilia();

    const [activities, goals] = await Promise.all([
      this.prisma.atividade.findMany({
        where: { projetoId },
        orderBy: [{ data: 'asc' }, { horaInicio: 'asc' }, { titulo: 'asc' }],
        select: {
          id: true,
          titulo: true,
          data: true,
          modalidade: { select: { id: true, nome: true } },
          inscricao: { select: { aberta: true, prazoInscricao: true, prazoHora: true } },
          inscricoes: {
            where: { situacao: SituacaoInscricao.CONFIRMADA },
            select: { participanteId: true },
          },
          presencas: {
            select: {
              presente: true,
              inscricao: { select: { participanteId: true, situacao: true } },
            },
          },
        },
      }),
      this.prisma.meta.findMany({
        where: { projetoId },
        include: {
          metaPai: { select: { ordem: true } },
          _count: {
            select: { arquivos: { where: { arquivo: { removidoEm: null } } }, etapas: true },
          },
        },
      }),
    ]);

    const realized = activities.filter((activity) => isoDate(activity.data)! <= today);
    const participation = realized.map((activity) => ({
      activity,
      presentes: activity.presencas
        .filter((mark) => mark.presente)
        .map((mark) => mark.inscricao?.participanteId ?? null),
      chamadaFeita: activity.presencas.length > 0,
      // Quem perdeu a confirmação depois da chamada não entra na contagem do cartão; o avulso entra.
      presentesNaVaga: activity.presencas.filter(
        (mark) =>
          mark.presente &&
          (!mark.inscricao || mark.inscricao.situacao === SituacaoInscricao.CONFIRMADA),
      ).length,
      confirmados: activity.inscricoes.map((row) => row.participanteId),
    }));

    const leaves = goals
      .filter((goal) => goal._count.etapas === 0)
      .sort(compareGoalNumber)
      .map((goal) => ({
        goal,
        rascunho:
          draftFields({
            ...goal,
            periodoInicio: isoDate(goal.periodoInicio),
            periodoFim: isoDate(goal.periodoFim),
            etapas: 0,
          }).length > 0,
      }));

    return {
      projetoId,
      geradoEm: new Date().toISOString(),
      participacaoPorAtividade: participation.map((item) => ({
        atividadeId: item.activity.id,
        titulo: item.activity.titulo,
        data: isoDate(item.activity.data)!,
        modalidade: item.activity.modalidade.nome,
        chamadaFeita: item.chamadaFeita,
        presentes: item.presentesNaVaga,
        confirmadas: item.confirmados.length,
        avulsos: item.presentes.filter((person) => person === null).length,
      })),
      participacaoPorModalidade: participationByModality(
        participation.map((item) => ({
          modalidadeId: item.activity.modalidade.id,
          modalidade: item.activity.modalidade.nome,
          presentes: item.presentes,
          chamadaFeita: item.chamadaFeita,
          confirmados: item.confirmados,
        })),
      ),
      metasPorSituacao: goalsBySituation(
        leaves.map(({ goal, rascunho }) => ({ situacao: goal.situacao, rascunho })),
      ),
      comprovacoesPorMeta: leaves.map(({ goal }) => ({
        metaId: goal.id,
        numero: goalNumber(goal.ordem, goal.metaPai),
        objetivo: goal.objetivo,
        comprovacoes: goal._count.arquivos,
      })),
      inscricoesAbertas: activities.filter(
        (activity) =>
          activity.inscricao?.aberta &&
          isoDate(activity.data)! >= today &&
          storedWithinDeadline(activity.inscricao.prazoInscricao, activity.inscricao.prazoHora),
      ).length,
    };
  }

  async choice(usuarioId: string, perfil: Perfil): Promise<IndicatorChoiceResponse> {
    const user = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: usuarioId },
      select: { indicadores: true },
    });
    return this.choiceOf(perfil, user.indicadores);
  }

  async saveChoice(
    usuarioId: string,
    perfil: Perfil,
    indicadores: Indicator[],
  ): Promise<IndicatorChoiceResponse> {
    const disponiveis = availableIndicators(perfil);
    const fora = indicadores.filter((indicador) => !disponiveis.includes(indicador));
    if (fora.length > 0) {
      throw new BadRequestException({
        code: 'INDICATOR_NOT_AVAILABLE',
        message: 'Há indicadores que o seu perfil não vê.',
        details: { indicadores: fora },
      });
    }
    await this.prisma.usuario.update({ where: { id: usuarioId }, data: { indicadores } });
    return this.choiceOf(perfil, indicadores);
  }

  private choiceOf(perfil: Perfil, stored: readonly string[]): IndicatorChoiceResponse {
    const disponiveis = availableIndicators(perfil);
    const escolhidos = known(stored).filter((indicador) => disponiveis.includes(indicador));
    return escolhidos.length > 0
      ? { indicadores: escolhidos, disponiveis, padrao: false }
      : { indicadores: defaultIndicators(perfil), disponiveis, padrao: true };
  }
}
