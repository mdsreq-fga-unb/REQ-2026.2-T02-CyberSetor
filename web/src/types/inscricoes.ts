import type { CanalPedido, Revocation } from './participantes';
import type { RespostaInscricao, RespostaValor } from './perguntas';

export const CAMPOS_MINIMOS = ['NOME', 'TELEFONE', 'DATA_NASCIMENTO', 'CONSENTIMENTOS'] as const;

export type CampoMinimo = (typeof CAMPOS_MINIMOS)[number];

export const CAMPOS_ADICIONAIS = ['EMAIL', 'CPF', 'BAIRRO_REGIAO', 'ESCOLARIDADE'] as const;

export type CampoInscricao = (typeof CAMPOS_ADICIONAIS)[number];

export const CAMPOS_DUPLICIDADE = ['EMAIL', 'CPF'] as const;

export type CampoDuplicidade = (typeof CAMPOS_DUPLICIDADE)[number];

export interface Registration {
  atividadeId: string;
  versao: number;
  aberta: boolean;
  vagas: number;
  camposMinimos: CampoMinimo[];
  camposAdicionais: CampoInscricao[];
  campoDuplicidade: CampoDuplicidade;
  /** Toda inscrição aguarda a confirmação da vaga pela Gestão ou pelo Núcleo. */
  confirmacaoPelaEquipe: boolean;
  /** Com as vagas preenchidas, novas inscrições entram na lista de espera. */
  listaEspera: boolean;
  /** Com mais vagas, a espera é confirmada pela ordem de chegada. */
  promocaoAutomatica: boolean;
  termoCompromisso: string | null;
  /** Apresentação da atividade na página de inscrição. */
  apresentacao: string | null;
  /** Último dia para se inscrever (AAAA-MM-DD); encerra ao fim do dia ou na hora do prazo. */
  prazoInscricao: string | null;
  /** Hora do prazo (HH:MM), para encerramento decisivo; null = fim do dia. */
  prazoHora: string | null;
  /** WhatsApp do Instituto para dúvidas, só dígitos com DDD. */
  contatoWhatsapp: string | null;
  codigoPublico: string;
  linkPublico: string;
}

export interface OpenRegistrationInput {
  vagas: number;
  camposAdicionais: CampoInscricao[];
  campoDuplicidade: CampoDuplicidade;
  confirmacaoPelaEquipe?: boolean;
  listaEspera?: boolean;
  promocaoAutomatica?: boolean;
  termoCompromisso?: string;
  apresentacao?: string;
  prazoInscricao?: string;
  prazoHora?: string;
  contatoWhatsapp?: string;
}

export interface UpdateRegistrationInput {
  versao: number;
  aberta?: boolean;
  vagas?: number;
  camposAdicionais?: CampoInscricao[];
  campoDuplicidade?: CampoDuplicidade;
  confirmacaoPelaEquipe?: boolean;
  listaEspera?: boolean;
  promocaoAutomatica?: boolean;
  termoCompromisso?: string | null;
  apresentacao?: string | null;
  prazoInscricao?: string | null;
  prazoHora?: string | null;
  contatoWhatsapp?: string | null;
}

export type SituacaoInscricao = 'CONFIRMADA' | 'LISTA_ESPERA' | 'CANCELADA';

/** Pessoa inscrita na atividade, como a Gestão e o Núcleo Pedagógico veem. */
export interface RegisteredPerson {
  id: string;
  participanteId: string;
  nome: string;
  idade: number;
  menor: boolean;
  telefone: string;
  email: string | null;
  situacao: SituacaoInscricao;
  posicaoEspera: number | null;
  inscritoEm: string;
  /** Dadas na inscrição; continuam verdadeiras depois da revogação. */
  autorizaComunicados: boolean;
  autorizaImagem: boolean;
  comunicadosRevogacao: Revocation | null;
  imagemRevogacao: Revocation | null;
  responsavelNome: string | null;
  responsavelTelefone: string | null;
  /** Cancelamento ou desistência: data do pedido e canal. */
  cancelamento: { pedidoEm: string; canal: CanalPedido } | null;
  /**
   * Cadastro que já existia antes desta inscrição (RF22): reaproveitado, ou outro cadastro mais
   * antigo com o mesmo CPF ou e-mail. Só o indicador; os dados do outro cadastro não vêm (RNF05).
   */
  cadastroExistente: CadastroExistente | null;
  /** Último contato feito pela Gestão ou pelo Núcleo (data e hora). */
  contatoEm: string | null;
  /** Respostas às perguntas próprias, na ordem das perguntas; só as respondidas. */
  respostas?: RespostaInscricao[];
}

export type CadastroExistente = 'REAPROVEITADO' | 'EMAIL' | 'CPF';

export interface CancelRegistrationInput {
  canal: CanalPedido;
  pedidoEm: string;
}

export interface RegistrationList {
  confirmacaoPelaEquipe: boolean;
  vagas: number;
  confirmadas: number;
  emEspera: number;
  canceladas: number;
  inscricoes: RegisteredPerson[];
}

/** Inscrição presencial registrada pela Gestão ou pelo Núcleo. */
export interface CreateAssistedRegistrationInput {
  reaproveitarParticipanteId?: string;
  nome?: string;
  nomePreferencia?: string;
  telefone?: string;
  dataNascimento?: string;
  email?: string;
  cpf?: string;
  bairroRegiao?: string;
  escolaridade?: string;
  versaoAviso: string;
  versaoTermo?: string;
  autorizaComunicados: boolean;
  autorizaImagem: boolean;
  responsavelNome?: string;
  responsavelTelefone?: string;
  respostas?: Record<string, RespostaValor>;
}

export interface AssistedRegistrationResponse {
  id: string;
  situacao: SituacaoInscricao;
  posicaoEspera?: number | null;
  reaproveitouParticipante: boolean;
  participante: {
    id: string;
    nome: string;
  };
  inscritoEm: string;
}
