import type { CampoInscricao, SituacaoInscricao } from './inscricoes';
import type { PerguntaPublica, RespostaValor } from './perguntas';

export interface PublicActivity {
  titulo: string;
  data: string;
  /** Nulos nas atividades cadastradas antes do horário. */
  horaInicio: string | null;
  horaFim: string | null;
  cargaHorariaMinutos: number | null;
  local: string;
}

export interface PublicForm {
  atividade: PublicActivity;
  aberta: boolean;
  camposMinimos: string[];
  camposAdicionais: CampoInscricao[];
  aviso: { versao: string; texto: string };
  /** Compromissos da turma, com aceite obrigatório; null quando a atividade não tem. */
  termo: { versao: string; texto: string } | null;
  apresentacao: string | null;
  /** Último dia para se inscrever (AAAA-MM-DD). */
  prazoInscricao: string | null;
  /** Hora do prazo (HH:MM); null = fim do dia. */
  prazoHora: string | null;
  /** WhatsApp do Instituto para dúvidas, só dígitos com DDD. */
  contatoWhatsapp: string | null;
  /** Perguntas próprias ativas da atividade, na ordem da equipe. */
  perguntas?: PerguntaPublica[];
}

export interface PublicSubmission {
  nome: string;
  nomePreferencia?: string;
  telefone: string;
  dataNascimento: string;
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
  /** Só as perguntas respondidas, pelo id. */
  respostas?: Record<string, RespostaValor>;
}

export interface SubmittedRegistration {
  situacao: SituacaoInscricao;
  atividade: PublicActivity;
  inscritoEm: string;
}
