'use client';

import { ListError } from '@/components/list/list-states';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useProjectFiles } from '@/queries/arquivos';
import type { Pasta, ProjectFile } from '@/types/arquivos';
import type { Goal } from '@/types/metas';
import { goalKind, goalLabel } from '../metas/goal-tree';
import { FilesTable } from './files-table';

export function GoalEvidenceDialog({
  open,
  projectId,
  goal,
  goals,
  canRemove,
  onRemove,
  onClose,
}: {
  open: boolean;
  projectId: string;
  goal: Goal | null;
  goals: Goal[];
  canRemove: (pasta: Pasta) => boolean;
  onRemove: (file: ProjectFile) => void;
  onClose: () => void;
}) {
  const files = useProjectFiles(projectId, goal?.id, open && Boolean(goal));
  const label = goal ? goalLabel(goal).toLowerCase() : 'meta';
  const kind = goal ? goalKind(goal).toLowerCase() : 'meta';
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Comprovações da {label}</DialogTitle>
          <DialogDescription>{goal?.objetivo}</DialogDescription>
        </DialogHeader>
        {files.isPending ? (
          <Skeleton className="h-16 w-full" aria-hidden="true" />
        ) : files.error && !files.data ? (
          <ListError message="Não foi possível carregar as comprovações. Tente de novo." />
        ) : files.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma comprovação ligada a esta {kind}.</p>
        ) : (
          <FilesTable
            caption={`Comprovações da ${label}.`}
            files={files.data}
            goals={goals}
            showFolder
            canRemove={canRemove}
            onRemove={onRemove}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
