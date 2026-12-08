'use client';

import { ListError } from '@/components/list/list-states';
import { QuestionBuilder } from '@/components/question-builder';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import {
  useCreateQuestion,
  useDeleteQuestion,
  useQuestions,
  useReorderQuestions,
  useUpdateQuestion,
} from '@/queries/perguntas';
import type { Pergunta } from '@/types/perguntas';

export function questionFailure(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível falar com o servidor. Tente de novo.';
  if (error.code === 'VERSION_CONFLICT') {
    return 'Outra pessoa alterou esta pergunta. A lista foi recarregada: confira e tente de novo.';
  }
  if (error.code === 'QUESTION_LIMIT') {
    return 'Limite de 10 perguntas ativas. Desative uma pergunta para incluir outra.';
  }
  if (error.code === 'QUESTION_FROZEN') {
    return 'Esta pergunta já recebeu resposta e só pode ser desativada.';
  }
  if (error.code === 'INVALID_OPTIONS') {
    return 'Só as perguntas de escolha têm opções: de 2 a 8, sem repetir.';
  }
  if (error.code === 'INVALID_ORDER') {
    return 'A lista de perguntas mudou. Ela foi recarregada: confira a ordem e tente de novo.';
  }
  if (error.code === 'INSTRUMENT_INACTIVE') {
    return 'O projeto está inativo e não altera as perguntas da inscrição.';
  }
  if (error.code === 'REGISTRATION_NOT_OPENED') {
    return 'Abra a inscrição desta atividade antes de incluir perguntas.';
  }
  if (error.status === 404) {
    return 'A pergunta não foi encontrada. A lista foi recarregada: confira e tente de novo.';
  }
  if (error.status === 403) return 'O seu perfil não altera as perguntas da inscrição.';
  return 'Não foi possível salvar a pergunta. Tente de novo.';
}

/** Perguntas próprias da inscrição: cada mudança grava na hora e já vale na página pública. */
export function RegistrationQuestions({
  activityId,
  editable,
}: {
  activityId: string;
  editable: boolean;
}) {
  const questions = useQuestions(activityId);
  const create = useCreateQuestion(activityId);
  const update = useUpdateQuestion(activityId);
  const remove = useDeleteQuestion(activityId);
  const reorder = useReorderQuestions(activityId);

  async function attempt(action: () => Promise<unknown>, done: string) {
    try {
      await action();
      toast.add({ type: 'success', title: done });
    } catch (error) {
      return questionFailure(error);
    }
  }

  function move(question: Pergunta, direction: -1 | 1) {
    const ids = (questions.data ?? []).map((item) => item.id);
    const from = ids.indexOf(question.id);
    const to = from + direction;
    [ids[from], ids[to]] = [ids[to]!, ids[from]!];
    return attempt(() => reorder.mutateAsync(ids), 'Ordem das perguntas salva');
  }

  return (
    <section
      aria-labelledby="perguntas-heading"
      className="flex flex-col gap-3 rounded-lg border bg-card p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="perguntas-heading" className="text-base font-semibold">
          Perguntas desta atividade
        </h2>
        <p className="text-sm text-muted-foreground">
          Peça só o que a atividade precisa e diga para que serve. Não pergunte raça, religião,
          saúde nem outro dado sensível, nem o que já tem campo próprio, como CPF, e-mail e
          telefone.
        </p>
      </div>
      {questions.isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Carregando as perguntas">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : questions.isError ? (
        <div className="flex flex-col gap-3">
          <ListError message="Não foi possível carregar as perguntas. Tente de novo." />
          <Button variant="outline" className="self-start" onClick={() => void questions.refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : (
        <QuestionBuilder
          questions={questions.data}
          editable={editable}
          onCreate={(input) =>
            attempt(
              () => create.mutateAsync(input),
              'Pergunta incluída. Já aparece na página pública.',
            )
          }
          onUpdate={(question, input) =>
            attempt(
              () =>
                update.mutateAsync({
                  id: question.id,
                  data: { versao: question.versao, ...input },
                }),
              'Pergunta atualizada',
            )
          }
          onToggle={(question) =>
            attempt(
              () =>
                update.mutateAsync({
                  id: question.id,
                  data: { versao: question.versao, ativa: !question.ativa },
                }),
              question.ativa
                ? 'Pergunta desativada. Sai da página pública e continua nas respostas antigas.'
                : 'Pergunta reativada. Volta a aparecer na página pública.',
            )
          }
          onRemove={(question) =>
            attempt(() => remove.mutateAsync(question.id), 'Pergunta removida')
          }
          onMove={move}
        />
      )}
    </section>
  );
}
