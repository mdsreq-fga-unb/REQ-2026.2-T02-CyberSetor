'use client';

import { ListCard } from '@/components/list/list-states';
import { RowActionsMenu, type RowAction } from '@/components/list/row-actions-menu';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { formatDate } from '@/lib/br';
import { fetchProjectFileDownload } from '@/queries/arquivos';
import type { Pasta, ProjectFile } from '@/types/arquivos';
import type { Goal } from '@/types/metas';
import { goalNumber } from '../metas/goal-tree';
import { formatBytes } from '../instrumentos/format';
import { PASTA_LABEL } from './format';

export async function downloadProjectFile(file: ProjectFile) {
  try {
    const { url } = await fetchProjectFileDownload(file.id);
    window.open(url, '_blank', 'noopener,noreferrer');
  } catch {
    toast.add({
      type: 'error',
      title: `Não foi possível baixar ${file.nomeArquivo}. Tente de novo.`,
    });
  }
}

export function FilesTable({
  caption,
  files,
  goals,
  showFolder = false,
  canRemove,
  onRemove,
}: {
  caption: string;
  files: ProjectFile[];
  goals: Goal[];
  showFolder?: boolean;
  canRemove: (pasta: Pasta) => boolean;
  onRemove: (file: ProjectFile) => void;
}) {
  const numberOf = (meta: ProjectFile['metas'][number]) => {
    const goal = goals.find((item) => item.id === meta.id);
    return goal ? goalNumber(goal) : String(meta.ordem);
  };
  const actionsFor = (file: ProjectFile): RowAction[] => [
    { label: 'Baixar', onSelect: () => void downloadProjectFile(file) },
    ...(canRemove(file.pasta)
      ? [{ label: 'Remover', destructive: true, onSelect: () => onRemove(file) }]
      : []),
  ];
  return (
    <ListCard>
      <Table>
        <TableCaption className="sr-only">{caption}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="px-4">
              Arquivo
            </TableHead>
            <TableHead scope="col" className="hidden w-36 md:table-cell">
              Referência
            </TableHead>
            <TableHead scope="col" className="w-16 px-4">
              <span className="sr-only">Ações</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {files.map((file) => (
            <TableRow key={file.id} data-file-id={file.id}>
              <TableCell className="px-4 py-3 whitespace-normal">
                <div className="flex flex-col gap-1">
                  <span className="font-medium break-all">{file.nomeArquivo}</span>
                  <span>{file.descricao}</span>
                  <span className="text-sm text-muted-foreground">
                    {showFolder && `${PASTA_LABEL[file.pasta]} · `}
                    {formatBytes(file.tamanho)} · enviado por {file.enviadoPor.nome}
                    <span className="md:hidden"> · {formatDate(file.dataReferencia)}</span>
                  </span>
                  {file.metas.length > 0 && (
                    <span className="text-sm text-muted-foreground">
                      Metas: {file.metas.map(numberOf).join(', ')}
                    </span>
                  )}
                  {file.atividade && (
                    <span className="text-sm text-muted-foreground">
                      Atividade: {file.atividade.titulo}
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {formatDate(file.dataReferencia)}
              </TableCell>
              <TableCell className="px-4 text-right">
                <RowActionsMenu label={`Ações de ${file.nomeArquivo}`} actions={actionsFor(file)} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ListCard>
  );
}
