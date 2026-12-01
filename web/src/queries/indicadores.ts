import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authorizedRequest } from '@/auth/session';
import type { IndicadorCodigo, IndicatorChoice, ProjectIndicators } from '@/types/indicadores';

export function projectIndicatorsKey(projectId: string) {
  return ['projetos', projectId, 'indicadores'] as const;
}

export const myIndicatorsKey = ['usuario', 'indicadores'] as const;

export function useProjectIndicators(projectId: string, enabled = true) {
  return useQuery({
    queryKey: projectIndicatorsKey(projectId),
    queryFn: () =>
      authorizedRequest<ProjectIndicators>(`/projects/${encodeURIComponent(projectId)}/indicators`),
    enabled: Boolean(projectId && enabled),
  });
}

export function useMyIndicators(enabled = true) {
  return useQuery({
    queryKey: myIndicatorsKey,
    queryFn: () => authorizedRequest<IndicatorChoice>('/users/me/indicators'),
    enabled,
  });
}

export function useSaveMyIndicators() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (indicadores: IndicadorCodigo[]) =>
      authorizedRequest<IndicatorChoice>('/users/me/indicators', {
        method: 'PUT',
        body: { indicadores },
      }),
    onSuccess: (choice) => queryClient.setQueryData(myIndicatorsKey, choice),
  });
}
