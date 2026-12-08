import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authorizedRequest } from '@/auth/session';
import type { Visibility, VisibilityChange } from '@/types/visibilidade';

export const visibilityKey = ['visibilidade'] as const;

export function useVisibility() {
  return useQuery({
    queryKey: visibilityKey,
    queryFn: () => authorizedRequest<Visibility>('/visibility'),
  });
}

export function useUpdateVisibility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (alteracoes: VisibilityChange[]) =>
      authorizedRequest<Visibility>('/visibility', { method: 'PUT', body: { alteracoes } }),
    onSuccess: (table) => {
      queryClient.setQueryData(visibilityKey, table);
      // A chamada já lê a tabela para mostrar ou esconder os nomes.
      return queryClient.invalidateQueries({ queryKey: ['atividades'] });
    },
  });
}
