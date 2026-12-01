import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { authorizedRequest } from '@/auth/session';
import type { ProjectFile, ProjectFileDownload, UploadProjectFileInput } from '@/types/arquivos';
import { goalsKey } from './metas';

export function projectFilesKey(projectId: string) {
  return ['projetos', projectId, 'arquivos'] as const;
}

export function useProjectFiles(projectId: string, metaId?: string, enabled = true) {
  return useQuery({
    queryKey: [...projectFilesKey(projectId), metaId ?? ''],
    queryFn: () =>
      authorizedRequest<ProjectFile[]>(
        `/projects/${encodeURIComponent(projectId)}/files${
          metaId ? `?metaId=${encodeURIComponent(metaId)}` : ''
        }`,
      ),
    enabled: Boolean(projectId && enabled),
  });
}

function refresh(queryClient: QueryClient, projectId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: projectFilesKey(projectId) }),
    queryClient.invalidateQueries({ queryKey: goalsKey(projectId) }),
  ]);
}

export function useUploadProjectFile(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UploadProjectFileInput) => {
      const body = new FormData();
      body.append('arquivo', input.arquivo);
      body.append('pasta', input.pasta);
      body.append('dataReferencia', input.dataReferencia);
      body.append('descricao', input.descricao);
      for (const metaId of input.metaIds) body.append('metaIds', metaId);
      if (input.atividadeId) body.append('atividadeId', input.atividadeId);
      return authorizedRequest<ProjectFile>(`/projects/${encodeURIComponent(projectId)}/files`, {
        method: 'POST',
        body,
      });
    },
    onSuccess: () => refresh(queryClient, projectId),
  });
}

export function useRemoveProjectFile(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, justificativa }: { id: string; justificativa: string }) =>
      authorizedRequest<ProjectFile>(`/project-files/${encodeURIComponent(id)}/removal`, {
        method: 'POST',
        body: { justificativa },
      }),
    onSuccess: () => refresh(queryClient, projectId),
  });
}

export function fetchProjectFileDownload(id: string): Promise<ProjectFileDownload> {
  return authorizedRequest<ProjectFileDownload>(
    `/project-files/${encodeURIComponent(id)}/download`,
  );
}
