import type { Activity } from '@/types/atividades';
import type { PublicForm } from '@/types/inscricao-publica';
import type { Registration } from '@/types/inscricoes';
import type { Pergunta, PerguntaPublica } from '@/types/perguntas';
import { HH_MM } from '@/lib/schemas';
import { isValidPhone } from '@/lib/br';
import type { RegistrationConfigValues } from './registration-form-dialog';

// O campo de data emite anos parciais (0002, 0020...) enquanto a pessoa digita.
const COMPLETE_DATE = /^20\d{2}-\d{2}-\d{2}$/;

export const NOTICE_PLACEHOLDER =
  'Aqui aparece o aviso sobre o uso dos dados, no texto vigente do Instituto.';

/**
 * Página pública montada com o que a equipe está configurando. O aviso de dados vem da página já
 * publicada; antes de abrir a inscrição, entra o texto de exemplo.
 */
export function previewFormOf(
  activity: Activity,
  values: Partial<RegistrationConfigValues>,
  saved: Registration | null,
  notice: PublicForm['aviso'] | undefined,
  questions: readonly Pergunta[] = [],
): PublicForm {
  const termo = values.termoCompromisso?.trim();
  const text = (value: string | undefined) => value?.trim() || null;
  const prazo = COMPLETE_DATE.test(values.prazoInscricao ?? '') ? values.prazoInscricao! : null;
  const hora = prazo && HH_MM.test(values.prazoHora ?? '') ? values.prazoHora! : null;
  const whatsapp = values.contatoWhatsapp ?? '';
  return {
    atividade: {
      titulo: activity.titulo,
      data: activity.data,
      horaInicio: activity.horaInicio,
      horaFim: activity.horaFim,
      cargaHorariaMinutos: activity.cargaHorariaMinutos,
      local: activity.local,
    },
    aberta: saved ? (values.aberta ?? saved.aberta) : true,
    camposMinimos: saved?.camposMinimos ?? [],
    camposAdicionais: values.camposAdicionais ?? [],
    aviso: notice ?? { versao: '', texto: NOTICE_PLACEHOLDER },
    termo: termo ? { versao: '', texto: termo } : null,
    apresentacao: text(values.apresentacao),
    prazoInscricao: prazo,
    prazoHora: hora,
    contatoWhatsapp: isValidPhone(whatsapp) ? whatsapp : null,
    perguntas: publicQuestionsOf(questions),
  };
}

/** Como a página pública mostra as perguntas: só as ativas, na ordem da equipe. */
export function publicQuestionsOf(questions: readonly Pergunta[]): PerguntaPublica[] {
  return questions
    .filter((question) => question.ativa)
    .sort((a, b) => a.ordem - b.ordem)
    .map(({ id, tipo, texto, finalidade, obrigatoria, opcoes }) => ({
      id,
      tipo,
      texto,
      finalidade,
      obrigatoria,
      opcoes,
    }));
}
