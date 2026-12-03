import { useQuery } from '@tanstack/react-query';
import { authorizedRequest } from '@/auth/session';
import { ApiError } from '@/lib/api';

export interface MissingEvidence {
  metaId: string;
  metaOrdem: number;
  /** "1" ou "1.2"; ausente em API que ainda manda só a posição. */
  numero?: string;
  metaObjetivo: string;
  atividadeId: string;
  atividadeTitulo: string;
  atividadeData: string;
}

export interface WaitingRegistrations {
  atividadeId: string;
  atividadeTitulo: string;
  atividadeData: string;
  aguardando: number;
  vagas: number | null;
  confirmadas: number;
}

export interface ProjectOverviewData {
  comprovacoesFaltando: MissingEvidence[];
  inscricoesAguardando: WaitingRegistrations[];
}

/** Nulo enquanto a API não tem a rota (404). */
export function useProjectOverview(projectId: string | undefined) {
  return useQuery({
    queryKey: ['projetos', projectId, 'visao-geral'],
    queryFn: async (): Promise<ProjectOverviewData | null> => {
      try {
        return await authorizedRequest<ProjectOverviewData>(
          `/projects/${encodeURIComponent(projectId ?? '')}/overview`,
        );
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(projectId),
  });
}
