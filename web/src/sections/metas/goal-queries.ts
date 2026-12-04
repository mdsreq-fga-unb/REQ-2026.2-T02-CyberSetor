import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authorizedRequest } from '@/auth/session';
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

export function forwardGoal(goal: Goal, setorId: string): Promise<Goal> {
  return authorizedRequest<Goal>(`/goals/${encodeURIComponent(goal.id)}/forward`, {
    method: 'POST',
    body: { setorId, versao: goal.versao },
  });
}

export function useForwardGoal(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ goal, setorId }: { goal: Goal; setorId: string }) => forwardGoal(goal, setorId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: goalsKey(projectId) }),
  });
}
