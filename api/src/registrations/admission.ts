import { SituacaoInscricao } from '../generated/prisma/enums.js';

export interface AdmissionRules {
  vagas: number;
  listaEspera: boolean;
  confirmacaoPelaEquipe: boolean;
}

/**
 * Situação de quem chega: com a confirmação pela equipe, sempre aguardando, sem limite; sem ela,
 * confirmada enquanto houver vaga e ninguém esperando, senão na espera, ou recusada sem espera.
 */
export function admission(
  regras: AdmissionRules,
  contagem: { confirmadas: number; esperando: number },
): SituacaoInscricao | 'FULL' {
  if (regras.confirmacaoPelaEquipe) return SituacaoInscricao.LISTA_ESPERA;
  if (contagem.confirmadas < regras.vagas && contagem.esperando === 0) {
    return SituacaoInscricao.CONFIRMADA;
  }
  return regras.listaEspera ? SituacaoInscricao.LISTA_ESPERA : 'FULL';
}

/** A espera anda sozinha só com a promoção automática e sem a confirmação pela equipe. */
export function promotesAutomatically(regras: {
  promocaoAutomatica: boolean;
  confirmacaoPelaEquipe: boolean;
}): boolean {
  return regras.promocaoAutomatica && !regras.confirmacaoPelaEquipe;
}
