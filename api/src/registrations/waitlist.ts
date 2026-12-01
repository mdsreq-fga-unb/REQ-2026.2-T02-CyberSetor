import { Prisma } from '../generated/prisma/client.js';
import { AutorTipo, CanalPedido, SituacaoInscricao } from '../generated/prisma/enums.js';
import type { AuditTrailService } from '../audit/audit-trail.service.js';
import { todayInBrasilia } from '../goals/goal-deadline.js';
import { admission, type AdmissionRules, promotesAutomatically } from './admission.js';

/**
 * Vagas e lista de espera da inscrição (HU-07c, RF14, RF15).
 *
 * Quem decide a vaga é a ordem de chegada (`ordemChegada`), atribuída depois da trava da linha
 * da configuração: envios concorrentes na última vaga entram um de cada vez, e só um confirma.
 * A posição na espera não é guardada; sai da ordem de chegada entre as inscrições em espera.
 */

/**
 * Trava a configuração da atividade até o fim da transação e devolve as regras em vigor; `null`
 * quando a inscrição da atividade nunca foi aberta.
 */
export async function lockRegistration(
  tx: Prisma.TransactionClient,
  atividadeId: string,
): Promise<RegistrationRules | null> {
  const [row] = await tx.$queryRaw<
    {
      vagas: number;
      lista_espera: boolean;
      promocao_automatica: boolean;
      confirmacao_pela_equipe: boolean;
    }[]
  >`
    SELECT "vagas", "lista_espera", "promocao_automatica", "confirmacao_pela_equipe" FROM "configuracao_inscricao" WHERE "atividade_id" = ${atividadeId}::uuid FOR UPDATE`;
  if (!row) return null;
  return {
    vagas: row.vagas,
    listaEspera: row.lista_espera,
    promocaoAutomatica: row.promocao_automatica,
    confirmacaoPelaEquipe: row.confirmacao_pela_equipe,
  };
}

export interface RegistrationRules extends AdmissionRules {
  promocaoAutomatica: boolean;
}

/** Há vaga confirmada livre: menos confirmadas que vagas. */
export async function hasVacancy(
  tx: Prisma.TransactionClient,
  atividadeId: string,
  vagas: number,
): Promise<boolean> {
  const confirmadas = await tx.inscricao.count({
    where: { atividadeId, situacao: SituacaoInscricao.CONFIRMADA },
  });
  return confirmadas < vagas;
}

/**
 * Situação da próxima inscrição pelas regras de `admission`; com gente na espera, a vaga livre é
 * de quem espera (pela promoção ou pela escolha do Núcleo), e a nova entra no fim da fila.
 */
export async function nextSituation(
  tx: Prisma.TransactionClient,
  atividadeId: string,
  regras: AdmissionRules,
): Promise<SituacaoInscricao | 'FULL'> {
  if (regras.confirmacaoPelaEquipe) return admission(regras, { confirmadas: 0, esperando: 0 });
  const [confirmadas, esperando] = await Promise.all([
    tx.inscricao.count({ where: { atividadeId, situacao: SituacaoInscricao.CONFIRMADA } }),
    tx.inscricao.count({ where: { atividadeId, situacao: SituacaoInscricao.LISTA_ESPERA } }),
  ]);
  return admission(regras, { confirmadas, esperando });
}

/** Posição (1, 2, …) de uma inscrição em espera, pela ordem de chegada. */
export async function waitlistPosition(
  tx: Prisma.TransactionClient,
  atividadeId: string,
  ordemChegada: number,
): Promise<number> {
  return tx.inscricao.count({
    where: {
      atividadeId,
      situacao: SituacaoInscricao.LISTA_ESPERA,
      ordemChegada: { lte: ordemChegada },
    },
  });
}

/**
 * Confirma, a pedido do Núcleo, uma inscrição da espera numa vaga livre, fora da ordem de chegada
 * quando a promoção automática estiver desligada. Devolve o motivo da recusa, se houver.
 */
export async function confirmFromWaitlist(
  tx: Prisma.TransactionClient,
  audit: AuditTrailService,
  atividadeId: string,
  inscricaoId: string,
  actor: { usuarioId: string; correlationId: string },
): Promise<'NOT_OPENED' | 'NOT_FOUND' | 'NOT_WAITING' | 'NO_VACANCY' | null> {
  const regras = await lockRegistration(tx, atividadeId);
  if (!regras) return 'NOT_OPENED';
  const inscricao = await tx.inscricao.findFirst({
    where: { id: inscricaoId, atividadeId },
    select: { situacao: true },
  });
  if (!inscricao) return 'NOT_FOUND';
  if (inscricao.situacao !== SituacaoInscricao.LISTA_ESPERA) return 'NOT_WAITING';
  if (!(await hasVacancy(tx, atividadeId, regras.vagas))) return 'NO_VACANCY';
  await tx.inscricao.update({
    where: { id: inscricaoId },
    data: { situacao: SituacaoInscricao.CONFIRMADA },
  });
  await audit.record(
    {
      autorTipo: AutorTipo.USUARIO,
      usuarioId: actor.usuarioId,
      acao: 'REGISTRATION_CONFIRMED_FROM_WAITLIST',
      entidade: 'inscricao',
      entidadeId: inscricaoId,
      antes: { situacao: SituacaoInscricao.LISTA_ESPERA },
      depois: { situacao: SituacaoInscricao.CONFIRMADA },
      correlationId: actor.correlationId,
    },
    tx,
  );
  return null;
}

/**
 * Cancelamento ou desistência registrado pelo Núcleo, com a data do pedido e o canal. A vaga
 * confirmada que se libera vai para a espera quando a promoção automática estiver ligada. A chave
 * de duplicidade sai da inscrição cancelada: a pessoa pode se inscrever de novo, e o cancelamento
 * continua na lista e na trilha.
 */
export async function cancelRegistration(
  tx: Prisma.TransactionClient,
  audit: AuditTrailService,
  atividadeId: string,
  inscricaoId: string,
  pedido: { canal: CanalPedido; pedidoEm: string },
  actor: { usuarioId: string; correlationId: string },
): Promise<'NOT_OPENED' | 'NOT_FOUND' | 'ALREADY_CANCELLED' | 'BEFORE_REGISTRATION' | null> {
  const regras = await lockRegistration(tx, atividadeId);
  if (!regras) return 'NOT_OPENED';
  const inscricao = await tx.inscricao.findFirst({
    where: { id: inscricaoId, atividadeId },
    select: { situacao: true, criadoEm: true },
  });
  if (!inscricao) return 'NOT_FOUND';
  if (inscricao.situacao === SituacaoInscricao.CANCELADA) return 'ALREADY_CANCELLED';
  if (pedido.pedidoEm < todayInBrasilia(inscricao.criadoEm)) return 'BEFORE_REGISTRATION';
  await tx.inscricao.update({
    where: { id: inscricaoId },
    data: {
      situacao: SituacaoInscricao.CANCELADA,
      chaveDuplicidade: null,
      canceladaEm: new Date(`${pedido.pedidoEm}T00:00:00.000Z`),
      cancelamentoCanal: pedido.canal,
    },
  });
  await audit.record(
    {
      autorTipo: AutorTipo.USUARIO,
      usuarioId: actor.usuarioId,
      acao: 'REGISTRATION_CANCELLED',
      entidade: 'inscricao',
      entidadeId: inscricaoId,
      antes: { situacao: inscricao.situacao },
      depois: {
        situacao: SituacaoInscricao.CANCELADA,
        canal: pedido.canal,
        pedidoEm: pedido.pedidoEm,
      },
      correlationId: actor.correlationId,
    },
    tx,
  );
  if (inscricao.situacao === SituacaoInscricao.CONFIRMADA && promotesAutomatically(regras)) {
    await promoteWaitlist(tx, audit, atividadeId, regras.vagas, actor);
  }
  return null;
}

/**
 * Com mais vagas, as primeiras da espera passam a confirmadas, na ordem de chegada. Com menos
 * vagas, ninguém perde a vaga já confirmada: só as novas inscrições vão para a espera.
 */
export async function promoteWaitlist(
  tx: Prisma.TransactionClient,
  audit: AuditTrailService,
  atividadeId: string,
  vagas: number,
  actor: { usuarioId: string; correlationId: string },
): Promise<void> {
  const confirmadas = await tx.inscricao.count({
    where: { atividadeId, situacao: SituacaoInscricao.CONFIRMADA },
  });
  if (confirmadas >= vagas) return;
  const promovidas = await tx.inscricao.findMany({
    where: { atividadeId, situacao: SituacaoInscricao.LISTA_ESPERA },
    orderBy: { ordemChegada: 'asc' },
    take: vagas - confirmadas,
    select: { id: true },
  });
  for (const { id } of promovidas) {
    await tx.inscricao.update({ where: { id }, data: { situacao: SituacaoInscricao.CONFIRMADA } });
    await audit.record(
      {
        autorTipo: AutorTipo.USUARIO,
        usuarioId: actor.usuarioId,
        acao: 'REGISTRATION_PROMOTED',
        entidade: 'inscricao',
        entidadeId: id,
        antes: { situacao: SituacaoInscricao.LISTA_ESPERA },
        depois: { situacao: SituacaoInscricao.CONFIRMADA },
        correlationId: actor.correlationId,
      },
      tx,
    );
  }
}

/**
 * Desfaz a confirmação feita pela equipe: a inscrição volta a aguardar na ordem de chegada
 * original, e a vaga liberada não anda a espera sozinha.
 */
export async function unconfirmRegistration(
  tx: Prisma.TransactionClient,
  audit: AuditTrailService,
  atividadeId: string,
  inscricaoId: string,
  actor: { usuarioId: string; correlationId: string },
): Promise<'NOT_OPENED' | 'NOT_FOUND' | 'TEAM_CONFIRMATION_OFF' | 'NOT_CONFIRMED' | null> {
  const regras = await lockRegistration(tx, atividadeId);
  if (!regras) return 'NOT_OPENED';
  const inscricao = await tx.inscricao.findFirst({
    where: { id: inscricaoId, atividadeId },
    select: { situacao: true },
  });
  if (!inscricao) return 'NOT_FOUND';
  if (!regras.confirmacaoPelaEquipe) return 'TEAM_CONFIRMATION_OFF';
  if (inscricao.situacao !== SituacaoInscricao.CONFIRMADA) return 'NOT_CONFIRMED';
  await tx.inscricao.update({
    where: { id: inscricaoId },
    data: { situacao: SituacaoInscricao.LISTA_ESPERA },
  });
  await audit.record(
    {
      autorTipo: AutorTipo.USUARIO,
      usuarioId: actor.usuarioId,
      acao: 'REGISTRATION_UNCONFIRMED',
      entidade: 'inscricao',
      entidadeId: inscricaoId,
      antes: { situacao: SituacaoInscricao.CONFIRMADA },
      depois: { situacao: SituacaoInscricao.LISTA_ESPERA },
      correlationId: actor.correlationId,
    },
    tx,
  );
  return null;
}

/** Marca o contato feito pela equipe agora, ou o limpa com `null`. */
export async function setContact(
  tx: Prisma.TransactionClient,
  audit: AuditTrailService,
  atividadeId: string,
  inscricaoId: string,
  contatoEm: Date | null,
  actor: { usuarioId: string; correlationId: string },
): Promise<'NOT_FOUND' | null> {
  const inscricao = await tx.inscricao.findFirst({
    where: { id: inscricaoId, atividadeId },
    select: { contatoEm: true },
  });
  if (!inscricao) return 'NOT_FOUND';
  await tx.inscricao.update({ where: { id: inscricaoId }, data: { contatoEm } });
  await audit.record(
    {
      autorTipo: AutorTipo.USUARIO,
      usuarioId: actor.usuarioId,
      acao: contatoEm ? 'REGISTRATION_CONTACTED' : 'REGISTRATION_CONTACT_CLEARED',
      entidade: 'inscricao',
      entidadeId: inscricaoId,
      antes: { contatoEm: inscricao.contatoEm?.toISOString() ?? null },
      depois: { contatoEm: contatoEm?.toISOString() ?? null },
      correlationId: actor.correlationId,
    },
    tx,
  );
  return null;
}
