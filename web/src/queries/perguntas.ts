import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authorizedRequest } from '@/auth/session';
import type { CreateQuestionInput, Pergunta, UpdateQuestionInput } from '@/types/perguntas';

export function questionsKey(activityId: string) {
  return ['atividades', activityId, 'perguntas'] as const;
}

function questionsPath(activityId: string, suffix = '') {
  return `/activities/${encodeURIComponent(activityId)}/registration/questions${suffix}`;
}

export function useQuestions(activityId: string, enabled = true) {
  return useQuery({
    queryKey: questionsKey(activityId),
    queryFn: () => authorizedRequest<Pergunta[]>(questionsPath(activityId)),
    enabled: Boolean(activityId && enabled),
  });
}

/** A página pública mostra só as ativas: muda junto com a lista da equipe. */
function useRefresh(activityId: string) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: questionsKey(activityId) }),
      queryClient.invalidateQueries({ queryKey: ['inscricao-publica'] }),
    ]);
}

export function useCreateQuestion(activityId: string) {
  const refresh = useRefresh(activityId);
  return useMutation({
    mutationFn: (data: CreateQuestionInput) =>
      authorizedRequest<Pergunta>(questionsPath(activityId), { method: 'POST', body: data }),
    onSettled: refresh,
  });
}

export function useUpdateQuestion(activityId: string) {
  const refresh = useRefresh(activityId);
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateQuestionInput }) =>
      authorizedRequest<Pergunta>(questionsPath(activityId, `/${encodeURIComponent(id)}`), {
        method: 'PATCH',
        body: data,
      }),
    onSettled: refresh,
  });
}

export function useDeleteQuestion(activityId: string) {
  const refresh = useRefresh(activityId);
  return useMutation({
    mutationFn: (id: string) =>
      authorizedRequest<void>(questionsPath(activityId, `/${encodeURIComponent(id)}`), {
        method: 'DELETE',
      }),
    onSettled: refresh,
  });
}

export function useReorderQuestions(activityId: string) {
  const queryClient = useQueryClient();
  const refresh = useRefresh(activityId);
  return useMutation({
    mutationFn: (ids: string[]) =>
      authorizedRequest<Pergunta[]>(questionsPath(activityId, '/order'), {
        method: 'PUT',
        body: { ids },
      }),
    onSuccess: (list) => queryClient.setQueryData(questionsKey(activityId), list),
    onSettled: refresh,
  });
}
