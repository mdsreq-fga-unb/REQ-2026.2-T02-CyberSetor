import { SituacaoInscricao } from '../generated/prisma/enums.js';
import { admission, promotesAutomatically } from './admission.js';

const livre = { confirmadas: 2, esperando: 0 };
const cheia = { confirmadas: 5, esperando: 0 };

describe('admission', () => {
  it('com a confirmação pela equipe, toda inscrição aguarda, mesmo com vaga livre', () => {
    const regras = { vagas: 5, listaEspera: true, confirmacaoPelaEquipe: true };
    expect(admission(regras, livre)).toBe(SituacaoInscricao.LISTA_ESPERA);
    expect(admission(regras, { confirmadas: 0, esperando: 0 })).toBe(
      SituacaoInscricao.LISTA_ESPERA,
    );
  });

  it('com a confirmação pela equipe, não há limite nem recusa por vagas preenchidas', () => {
    const regras = { vagas: 5, listaEspera: false, confirmacaoPelaEquipe: true };
    expect(admission(regras, { confirmadas: 5, esperando: 300 })).toBe(
      SituacaoInscricao.LISTA_ESPERA,
    );
  });

  it('sem ela, confirma enquanto houver vaga e ninguém esperando', () => {
    const regras = { vagas: 5, listaEspera: true, confirmacaoPelaEquipe: false };
    expect(admission(regras, livre)).toBe(SituacaoInscricao.CONFIRMADA);
    expect(admission(regras, { confirmadas: 2, esperando: 1 })).toBe(
      SituacaoInscricao.LISTA_ESPERA,
    );
    expect(admission(regras, cheia)).toBe(SituacaoInscricao.LISTA_ESPERA);
  });

  it('sem ela e sem lista de espera, recusa com as vagas preenchidas', () => {
    const regras = { vagas: 5, listaEspera: false, confirmacaoPelaEquipe: false };
    expect(admission(regras, cheia)).toBe('FULL');
  });
});

describe('promotesAutomatically', () => {
  it('só promove sozinha sem a confirmação pela equipe', () => {
    expect(promotesAutomatically({ promocaoAutomatica: true, confirmacaoPelaEquipe: false })).toBe(
      true,
    );
    expect(promotesAutomatically({ promocaoAutomatica: true, confirmacaoPelaEquipe: true })).toBe(
      false,
    );
    expect(promotesAutomatically({ promocaoAutomatica: false, confirmacaoPelaEquipe: false })).toBe(
      false,
    );
  });
});
