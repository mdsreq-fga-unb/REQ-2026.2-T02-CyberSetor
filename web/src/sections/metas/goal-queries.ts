import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authorizedRequest } from '@/auth/session';
import { ApiError } from '@/lib/api';
import { goalsKey } from '@/queries/metas';
import type { Goal, GoalResult } from '@/types/metas';

export function useGoalResults(projectId: string, goalId: string | undefined) {
  return useQuery({
    queryKey: [...goalsKey(projectId), goalId, 'resultados'],
    queryFn: () =>
      authorizedRequest<GoalResult[]>(`/goals/${encodeURIComponent(goalId ?? '')}/results`),
    enabled: Boolean(goalId),
  });
}

/** Encaminha pela rota própria; enquanto ela não existe (404), muda só a equipe pela edição. */
export async function forwardGoal(goal: Goal, setorId: string): Promise<Goal> {
  const id = encodeURIComponent(goal.id);
  try {
    return await authorizedRequest<Goal>(`/goals/${id}/forward`, {
      method: 'POST',
      body: { setorId, versao: goal.versao },
    });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    return authorizedRequest<Goal>(`/goals/${id}`, {
      method: 'PATCH',
      body: { setorId, versao: goal.versao },
    });
  }
}

export function useForwardGoal(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ goal, setorId }: { goal: Goal; setorId: string }) => forwardGoal(goal, setorId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: goalsKey(projectId) }),
  });
}
