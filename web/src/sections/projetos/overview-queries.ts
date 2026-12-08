import { useQuery } from '@tanstack/react-query';
import { authorizedRequest } from '@/auth/session';

export interface MissingEvidence {
  metaId: string;
  metaOrdem: number;
  /** "1" ou "1.2". */
  numero: string;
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

export function useProjectOverview(projectId: string | undefined) {
  return useQuery({
    queryKey: ['projetos', projectId, 'visao-geral'],
    queryFn: () =>
      authorizedRequest<ProjectOverviewData>(
        `/projects/${encodeURIComponent(projectId ?? '')}/overview`,
      ),
    enabled: Boolean(projectId),
  });
}
