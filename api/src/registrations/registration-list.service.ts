import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Actor } from '../accounts/accounts.service.js';
import { AuditTrailService } from '../audit/audit-trail.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { SituacaoInscricao } from '../generated/prisma/enums.js';
import { todayInBrasilia } from '../goals/goal-deadline.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { participantSearch } from '../participants/participant-search.js';
import { ageOn } from '../public-registrations/participant-data.js';
import type { CancelRegistrationDto, RegistrationListResponse } from './registration-list.dto.js';
import {
  cancelRegistration,
  confirmFromWaitlist,
  setContact,
  unconfirmRegistration,
} from './waitlist.js';
import { loadExistingRecords } from './existing-record.js';
import { answersOf } from './questions.service.js';

const ADULT_AGE = 18;

const ORDER: Record<SituacaoInscricao, number> = {
  [SituacaoInscricao.CONFIRMADA]: 0,
  [SituacaoInscricao.LISTA_ESPERA]: 1,
  [SituacaoInscricao.CANCELADA]: 2,
};

/** Lista nominal dos inscritos de uma atividade, para o Núcleo Pedagógico (HU-07c, RNF04). */
@Injectable()
export class RegistrationListService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** Cancelamento ou desistência, com data do pedido e canal; a vaga liberada anda a espera. */
  async cancel(
    atividadeId: string,
    inscricaoId: string,
    dto: CancelRegistrationDto,
    actor: Actor,
  ): Promise<RegistrationListResponse> {
    const pedidoEm = new Date(`${dto.pedidoEm}T00:00:00.000Z`);
    const exists =
      !Number.isNaN(pedidoEm.getTime()) && pedidoEm.toISOString().slice(0, 10) === dto.pedidoEm;
    if (!exists || dto.pedidoEm > todayInBrasilia()) {
      throw new BadRequestException({
        code: 'INVALID_REQUEST_DATE',
        message: 'Confira a data do pedido; ela não pode ser futura.',
      });
    }
    const refused = await this.prisma.$transaction(async (tx) => {
      await assertEditable(tx, atividadeId);
      return cancelRegistration(tx, this.audit, atividadeId, inscricaoId, dto, actor);
    });
    if (refused === 'NOT_OPENED') throw notOpened();
    if (refused === 'NOT_FOUND') throw new NotFoundException('Inscrição não encontrada.');
    if (refused === 'BEFORE_REGISTRATION') {
      throw new BadRequestException({
        code: 'INVALID_REQUEST_DATE',
        message: 'Confira a data do pedido; ela não pode ser anterior à inscrição.',
      });
    }
    if (refused === 'ALREADY_CANCELLED') {
      throw new ConflictException({
        code: 'ALREADY_CANCELLED',
        message: 'Esta inscrição já foi cancelada.',
      });
    }
    return this.list(atividadeId);
  }

  /** Vaga confirmada a uma pessoa da espera, quando há vaga livre (promoção manual). */
  async confirm(
    atividadeId: string,
    inscricaoId: string,
    actor: Actor,
  ): Promise<RegistrationListResponse> {
    const refused = await this.prisma.$transaction(async (tx) => {
      await assertEditable(tx, atividadeId);
      return confirmFromWaitlist(tx, this.audit, atividadeId, inscricaoId, actor);
    });
    if (refused === 'NOT_OPENED') throw notOpened();
    if (refused === 'NOT_FOUND') throw new NotFoundException('Inscrição não encontrada.');
    if (refused === 'NOT_WAITING') {
      throw new ConflictException({
        code: 'NOT_IN_WAITLIST',
        message: 'Esta inscrição não está na lista de espera.',
      });
    }
    if (refused === 'NO_VACANCY') {
      throw new ConflictException({
        code: 'NO_VACANCY',
        message: 'Não há vaga livre. Aumente as vagas da inscrição para confirmar.',
      });
    }
    return this.list(atividadeId);
  }

  /** Desfaz a confirmação: a inscrição volta a aguardar na ordem de chegada original. */
  async unconfirm(
    atividadeId: string,
    inscricaoId: string,
    actor: Actor,
  ): Promise<RegistrationListResponse> {
    const refused = await this.prisma.$transaction(async (tx) => {
      await assertEditable(tx, atividadeId);
      return unconfirmRegistration(tx, this.audit, atividadeId, inscricaoId, actor);
    });
    if (refused === 'NOT_OPENED') throw notOpened();
    if (refused === 'NOT_FOUND') throw new NotFoundException('Inscrição não encontrada.');
    if (refused === 'TEAM_CONFIRMATION_OFF') {
      throw new ConflictException({
        code: 'TEAM_CONFIRMATION_OFF',
        message: 'Nesta inscrição as vagas não são confirmadas pela equipe.',
      });
    }
    if (refused === 'NOT_CONFIRMED') {
      throw new ConflictException({
        code: 'NOT_CONFIRMED',
        message: 'Esta inscrição não está confirmada.',
      });
    }
    return this.list(atividadeId);
  }

  /** Contato feito agora pela equipe, ou desmarcado com `null`. */
  async contact(
    atividadeId: string,
    inscricaoId: string,
    contatoEm: Date | null,
    actor: Actor,
  ): Promise<RegistrationListResponse> {
    const refused = await this.prisma.$transaction(async (tx) => {
      await assertEditable(tx, atividadeId);
      const opened = await tx.configuracaoInscricao.count({ where: { atividadeId } });
      if (opened === 0) return 'NOT_OPENED' as const;
      return setContact(tx, this.audit, atividadeId, inscricaoId, contatoEm, actor);
    });
    if (refused === 'NOT_OPENED') throw notOpened();
    if (refused === 'NOT_FOUND') throw new NotFoundException('Inscrição não encontrada.');
    return this.list(atividadeId);
  }

  async list(atividadeId: string, busca?: string): Promise<RegistrationListResponse> {
    const config = await this.prisma.configuracaoInscricao.findUnique({
      where: { atividadeId },
      select: { vagas: true, campoDuplicidade: true, confirmacaoPelaEquipe: true },
    });
    if (!config) {
      const count = await this.prisma.atividade.count({ where: { id: atividadeId } });
      if (count === 0) throw new NotFoundException('Atividade não encontrada.');
      throw notOpened();
    }
    const search = participantSearch(busca);
    const found = search
      ? new Set(
          (
            await this.prisma.inscricao.findMany({
              where: { atividadeId, participante: search },
              select: { id: true },
            })
          ).map(({ id }) => id),
        )
      : null;
    const rows = await this.prisma.inscricao.findMany({
      where: { atividadeId },
      orderBy: { ordemChegada: 'asc' },
      include: {
        participante: {
          select: {
            nome: true,
            dataNascimento: true,
            telefone: true,
            email: true,
            cpf: true,
            criadoEm: true,
          },
        },
      },
    });

    const existing = await loadExistingRecords(
      this.prisma,
      config.campoDuplicidade,
      rows.map((row) => ({
        id: row.id,
        participanteId: row.participanteId,
        participanteCriadoEm: row.participante.criadoEm,
        criadoEm: row.criadoEm,
        email: row.participante.email,
        cpf: row.participante.cpf,
      })),
    );

    const perguntas = await this.prisma.perguntaInscricao.findMany({
      where: { atividadeId },
      orderBy: { ordem: 'asc' },
    });
    const today = todayInBrasilia();
    let espera = 0;
    const inscricoes = rows
      .map((row) => {
        const idade = ageOn(row.participante.dataNascimento.toISOString().slice(0, 10), today);
        const emEspera = row.situacao === SituacaoInscricao.LISTA_ESPERA;
        return {
          id: row.id,
          participanteId: row.participanteId,
          nome: row.participante.nome,
          idade,
          menor: idade < ADULT_AGE,
          telefone: row.participante.telefone,
          email: row.participante.email,
          situacao: row.situacao,
          posicaoEspera: emEspera ? ++espera : null,
          inscritoEm: row.criadoEm,
          contatoEm: row.contatoEm,
          cadastroExistente: existing.get(row.id) ?? null,
          respostas: answersOf(perguntas, row.respostas),
          autorizaComunicados: row.autorizaComunicados,
          autorizaImagem: row.autorizaImagem,
          comunicadosRevogacao:
            row.comunicadosRevogadosEm && row.comunicadosRevogacaoCanal
              ? {
                  pedidoEm: row.comunicadosRevogadosEm.toISOString().slice(0, 10),
                  canal: row.comunicadosRevogacaoCanal,
                }
              : null,
          imagemRevogacao:
            row.imagemRevogadaEm && row.imagemRevogacaoCanal
              ? {
                  pedidoEm: row.imagemRevogadaEm.toISOString().slice(0, 10),
                  canal: row.imagemRevogacaoCanal,
                }
              : null,
          responsavelNome: row.responsavelNome,
          responsavelTelefone: row.responsavelTelefone,
          cancelamento:
            row.canceladaEm && row.cancelamentoCanal
              ? {
                  pedidoEm: row.canceladaEm.toISOString().slice(0, 10),
                  canal: row.cancelamentoCanal,
                }
              : null,
        };
      })
      .sort((a, b) => ORDER[a.situacao] - ORDER[b.situacao]);

    const canceladas = rows.filter((row) => row.situacao === SituacaoInscricao.CANCELADA).length;
    return {
      vagas: config.vagas,
      confirmacaoPelaEquipe: config.confirmacaoPelaEquipe,
      confirmadas: inscricoes.length - espera - canceladas,
      emEspera: espera,
      canceladas,
      inscricoes: found ? inscricoes.filter(({ id }) => found.has(id)) : inscricoes,
    };
  }
}

/** Instrumento inativo não altera inscrições; lido dentro da transação que grava. */
async function assertEditable(tx: Prisma.TransactionClient, atividadeId: string): Promise<void> {
  const atividade = await tx.atividade.findUnique({
    where: { id: atividadeId },
    select: { projeto: { select: { instrumento: { select: { ativo: true } } } } },
  });
  if (!atividade) throw new NotFoundException('Atividade não encontrada.');
  if (!atividade.projeto.instrumento.ativo) {
    throw new ConflictException({
      code: 'INSTRUMENT_INACTIVE',
      message: 'O instrumento está inativo e não altera inscrições.',
    });
  }
}

function notOpened(): NotFoundException {
  return new NotFoundException({
    code: 'REGISTRATION_NOT_OPENED',
    message: 'A inscrição desta atividade ainda não foi aberta.',
  });
}
