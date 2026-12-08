import { Injectable } from '@nestjs/common';
import { deadlineAlert, DEADLINE_WARNING_DAYS, todayInBrasilia } from '../goals/goal-deadline.js';
import { compareGoalNumber, goalNumber } from '../goals/goal-steps.js';
import { Perfil, SituacaoInscricao, SituacaoMeta } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { INSTRUMENT_READERS } from '../instruments/instruments.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  AccountsSummaryResponse,
  DashboardResponse,
  GoalRefResponse,
  PanelResponse,
  ProjectRefResponse,
} from './dashboard.dto.js';

const LIST_SIZE = { prazos: 6, semResponsavel: 5, atividades: 5, vigencias: 4, inscricoes: 5 };
// Vagas da lista de prazos garantidas às metas que ainda vão vencer, para as vencidas antigas
// não esconderem as que pedem ação agora (CA-02b.2).
const DUE_SOON_SLOTS = 3;

// Inscritos no painel são as vagas confirmadas; a lista de espera não ocupa vaga (RF14).
const CONFIRMED = { where: { situacao: SituacaoInscricao.CONFIRMADA } };

const PROJECT_REF = { select: { id: true, codigo: true, titulo: true, instrumentoId: true } };

const GOAL_REF = {
  id: true,
  ordem: true,
  metaPai: { select: { ordem: true } },
  objetivo: true,
  periodoFim: true,
  situacao: true,
  projeto: PROJECT_REF,
  responsavel: { select: { id: true, ativo: true, pessoa: { select: { nome: true } } } },
} satisfies Prisma.MetaSelect;

type GoalRow = Prisma.MetaGetPayload<{ select: typeof GOAL_REF }>;

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dateOf(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

function addDays(iso: string, days: number): string {
  const date = dateOf(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return isoDate(date);
}

function deadline(row: GoalRow): number {
  return row.periodoFim?.getTime() ?? Infinity;
}

/** Ordem do plano; o mesmo número em projetos diferentes vai pelo código do projeto. */
function planOrder(a: GoalRow, b: GoalRow): number {
  return (
    compareGoalNumber(a, b) ||
    a.projeto.codigo.localeCompare(b.projeto.codigo) ||
    a.id.localeCompare(b.id)
  );
}

/** Do prazo mais próximo ao mais distante, sem prazo por último; no empate, a ordem do plano. */
function byDeadline(a: GoalRow, b: GoalRow): number {
  return deadline(a) - deadline(b) || planOrder(a, b);
}

function projectRef(row: ProjectRefResponse): ProjectRefResponse {
  return { id: row.id, codigo: row.codigo, titulo: row.titulo, instrumentoId: row.instrumentoId };
}

function goalRef(row: GoalRow, today: string): GoalRefResponse {
  const periodoFim = row.periodoFim ? isoDate(row.periodoFim) : null;
  return {
    metaId: row.id,
    ordem: row.ordem,
    numero: goalNumber(row.ordem, row.metaPai),
    objetivo: row.objetivo,
    periodoFim,
    alerta: deadlineAlert(periodoFim, row.situacao, today),
    responsavel: row.responsavel
      ? { id: row.responsavel.id, nome: row.responsavel.pessoa.nome, ativo: row.responsavel.ativo }
      : null,
    projeto: projectRef(row.projeto),
  };
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(usuarioId: string, perfil: Perfil, now: Date = new Date()): Promise<DashboardResponse> {
    const user = await this.prisma.usuario.findUniqueOrThrow({
      where: { id: usuarioId },
      select: {
        perfil: true,
        pessoa: { select: { nome: true, setor: { select: { id: true, nome: true } } } },
      },
    });
    return {
      usuario: { nome: user.pessoa.nome, perfil: user.perfil, setor: user.pessoa.setor },
      painel: (INSTRUMENT_READERS as Perfil[]).includes(perfil)
        ? await this.panel(usuarioId, now)
        : null,
      contas: perfil === Perfil.ADMINISTRACAO_SISTEMA ? await this.accounts(now) : null,
    };
  }

  private async panel(usuarioId: string, now: Date): Promise<PanelResponse> {
    const today = todayInBrasilia(now);
    const todayDate = dateOf(today);
    const warningDate = dateOf(addDays(today, DEADLINE_WARNING_DAYS));
    // Metas e atividades de instrumento desativado saem do painel.
    const openGoal = {
      situacao: { not: SituacaoMeta.CONCLUIDA },
      projeto: { instrumento: { ativo: true } },
    } satisfies Prisma.MetaWhereInput;
    const upcoming = {
      data: { gte: todayDate, lte: warningDate },
      projeto: { instrumento: { ativo: true } },
    } satisfies Prisma.AtividadeWhereInput;
    const dueSoon = { ...openGoal, periodoFim: { gte: todayDate, lte: warningDate } };
    const overdue = { ...openGoal, periodoFim: { lt: todayDate } };
    const unowned = { ...openGoal, responsavelId: null };
    // Inscrição aberta de atividade que ainda vai acontecer, em qualquer data futura.
    const openRegistration = {
      aberta: true,
      atividade: { data: { gte: todayDate }, projeto: { instrumento: { ativo: true } } },
    } satisfies Prisma.ConfiguracaoInscricaoWhereInput;

    const [
      minhasMetas,
      metasVencendo,
      metasVencidas,
      metasSemResponsavel,
      inscricoesAbertas,
      atividadesProximas,
      vencendo,
      vencidas,
      semResponsavel,
      atividades,
      inscricoes,
      vigencias,
    ] = await this.prisma.$transaction([
      this.prisma.meta.count({ where: { ...openGoal, responsavelId: usuarioId } }),
      this.prisma.meta.count({ where: dueSoon }),
      this.prisma.meta.count({ where: overdue }),
      this.prisma.meta.count({ where: unowned }),
      this.prisma.configuracaoInscricao.count({ where: openRegistration }),
      this.prisma.atividade.count({ where: upcoming }),
      // Sem limite no banco: o corte vem depois da ordem do plano, que o banco não aplica.
      this.prisma.meta.findMany({ where: dueSoon, select: GOAL_REF }),
      this.prisma.meta.findMany({ where: overdue, select: GOAL_REF }),
      this.prisma.meta.findMany({ where: unowned, select: GOAL_REF }),
      this.prisma.atividade.findMany({
        where: upcoming,
        select: {
          id: true,
          titulo: true,
          data: true,
          local: true,
          projeto: PROJECT_REF,
          inscricao: { select: { aberta: true, vagas: true, codigoPublico: true } },
          _count: { select: { inscricoes: CONFIRMED } },
        },
        orderBy: [{ data: 'asc' }, { titulo: 'asc' }],
        take: LIST_SIZE.atividades,
      }),
      this.prisma.configuracaoInscricao.findMany({
        where: openRegistration,
        select: {
          vagas: true,
          codigoPublico: true,
          atividade: {
            select: {
              id: true,
              titulo: true,
              data: true,
              local: true,
              projeto: PROJECT_REF,
              _count: { select: { inscricoes: CONFIRMED } },
            },
          },
        },
        orderBy: [{ atividade: { data: 'asc' } }, { atividade: { titulo: 'asc' } }],
        take: LIST_SIZE.inscricoes,
      }),
      this.prisma.instrumento.findMany({
        where: { ativo: true },
        select: {
          id: true,
          numeroProcesso: true,
          orgaoConcedente: true,
          vigenciaInicio: true,
          vigenciaFim: true,
        },
        orderBy: [{ vigenciaFim: 'asc' }, { numeroProcesso: 'asc' }],
        take: LIST_SIZE.vigencias,
      }),
    ]);

    // Vencidas mais recentes primeiro na seleção; na tela, do prazo mais antigo ao mais próximo.
    const recentOverdue = vencidas.sort((a, b) => deadline(b) - deadline(a) || planOrder(a, b));
    const dueSoonShown = vencendo
      .sort(byDeadline)
      .slice(0, Math.max(DUE_SOON_SLOTS, LIST_SIZE.prazos - recentOverdue.length));
    const overdueShown = recentOverdue
      .slice(0, LIST_SIZE.prazos - dueSoonShown.length)
      .sort(byDeadline);
    const prazos = [...overdueShown, ...dueSoonShown].slice(0, LIST_SIZE.prazos);

    return {
      hoje: today,
      resumo: {
        minhasMetas,
        metasVencendo,
        metasVencidas,
        metasSemResponsavel,
        inscricoesAbertas,
        atividadesProximas,
      },
      prazos: prazos.map((row) => goalRef(row, today)),
      semResponsavel: semResponsavel
        .sort(byDeadline)
        .slice(0, LIST_SIZE.semResponsavel)
        .map((row) => goalRef(row, today)),
      proximasAtividades: atividades.map((row) => ({
        id: row.id,
        titulo: row.titulo,
        data: isoDate(row.data),
        local: row.local,
        projeto: projectRef(row.projeto),
        inscricao: row.inscricao
          ? {
              aberta: row.inscricao.aberta,
              vagas: row.inscricao.vagas,
              inscritos: row._count.inscricoes,
              linkPublico: `/inscrever/${row.inscricao.codigoPublico}`,
            }
          : null,
      })),
      inscricoesAbertas: inscricoes.map((row) => ({
        atividadeId: row.atividade.id,
        titulo: row.atividade.titulo,
        data: isoDate(row.atividade.data),
        local: row.atividade.local,
        projeto: projectRef(row.atividade.projeto),
        vagas: row.vagas,
        inscritos: row.atividade._count.inscricoes,
        linkPublico: `/inscrever/${row.codigoPublico}`,
      })),
      vigencias: vigencias.map((row) => ({
        id: row.id,
        numeroProcesso: row.numeroProcesso,
        orgaoConcedente: row.orgaoConcedente,
        vigenciaInicio: isoDate(row.vigenciaInicio),
        vigenciaFim: isoDate(row.vigenciaFim),
      })),
    };
  }

  private async accounts(now: Date): Promise<AccountsSummaryResponse> {
    const [ativas, bloqueadas, aguardandoPrimeiroAcesso] = await this.prisma.$transaction([
      this.prisma.usuario.count({ where: { ativo: true } }),
      this.prisma.usuario.count({ where: { ativo: true, bloqueadoAte: { gt: now } } }),
      this.prisma.usuario.count({ where: { ativo: true, deveTrocarSenha: true } }),
    ]);
    return { ativas, bloqueadas, aguardandoPrimeiroAcesso };
  }
}
