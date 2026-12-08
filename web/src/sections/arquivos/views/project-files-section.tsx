'use client';

import { FolderOpenIcon, UploadIcon } from 'lucide-react';
import { ListEmpty, ListError } from '@/components/list/list-states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError } from '@/lib/api';
import { useProjectFiles } from '@/queries/arquivos';
import type { Pasta, ProjectFile } from '@/types/arquivos';
import type { Goal } from '@/types/metas';
import { PASTA_LABEL } from '../format';
import { FilesTable } from '../files-table';

function loadFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta os arquivos do projeto.';
  }
  return 'Não foi possível carregar os arquivos. Tente de novo.';
}

/** Arquivos do projeto por pasta, da data de referência mais recente para a mais antiga. */
export function ProjectFilesSection({
  projectId,
  folders,
  goals,
  canSend,
  canRemove,
  onSend,
  onRemove,
}: {
  projectId: string;
  /** Pastas que o perfil vê. */
  folders: Pasta[];
  goals: Goal[];
  canSend: boolean;
  canRemove: (pasta: Pasta) => boolean;
  onSend: () => void;
  onRemove: (file: ProjectFile) => void;
}) {
  const files = useProjectFiles(projectId);
  const sendButton = canSend && (
    <Button onClick={onSend}>
      <UploadIcon data-icon="inline-start" />
      Enviar arquivo
    </Button>
  );

  return (
    <section aria-labelledby="arquivos-titulo" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="arquivos-titulo" className="text-lg font-semibold">
          Arquivos
        </h2>
        {files.data && files.data.length > 0 && sendButton}
      </div>
      {files.isPending ? (
        <div className="flex flex-col gap-2" aria-hidden="true">
          <Skeleton className="h-5 w-full max-w-sm" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : files.error && !files.data ? (
        <ListError message={loadFailure(files.error)} />
      ) : files.data.length === 0 ? (
        <ListEmpty
          icon={FolderOpenIcon}
          title="Nenhum arquivo neste projeto"
          description="Envie as comprovações, os documentos de gestão e o material de comunicação, cada um na sua pasta."
          action={sendButton || undefined}
        />
      ) : (
        folders.map((pasta) => {
          const inFolder = files.data.filter((file) => file.pasta === pasta);
          const id = `pasta-${pasta.toLowerCase()}`;
          return (
            <section key={pasta} aria-labelledby={id} className="flex flex-col gap-2">
              <h3 id={id} className="font-medium">
                {PASTA_LABEL[pasta]} ({inFolder.length})
              </h3>
              {inFolder.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum arquivo nesta pasta.</p>
              ) : (
                <FilesTable
                  caption={`Arquivos da pasta ${PASTA_LABEL[pasta]}.`}
                  files={inFolder}
                  goals={goals}
                  canRemove={canRemove}
                  onRemove={onRemove}
                />
              )}
            </section>
          );
        })
      )}
    </section>
  );
}
