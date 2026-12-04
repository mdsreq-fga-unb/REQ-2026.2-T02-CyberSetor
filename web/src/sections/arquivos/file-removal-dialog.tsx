'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api';
import { useRemoveProjectFile } from '@/queries/arquivos';
import type { ProjectFile } from '@/types/arquivos';

function failureOf(error: unknown): string {
  if (error instanceof ApiError && [400, 403, 404, 409].includes(error.status)) {
    return error.message;
  }
  return 'Não foi possível remover o arquivo. Tente de novo.';
}

export function FileRemovalDialog({
  open,
  projectId,
  file,
  onClose,
  onRemoved,
}: {
  open: boolean;
  projectId: string;
  file: ProjectFile | null;
  onClose: () => void;
  onRemoved: (file: ProjectFile) => void;
}) {
  const remove = useRemoveProjectFile(projectId);
  const [justificativa, setJustificativa] = useState('');
  const [invalid, setInvalid] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const place = useRef<{ row: Element; index: number; around: Element[] } | null>(null);

  // Com as comprovações abertas sobre o painel da meta, o arquivo aparece duas vezes; a linha de
  // cima é a última do documento.
  useEffect(() => {
    if (!open || !file) return;
    const row = [...document.querySelectorAll(`tr[data-file-id="${CSS.escape(file.id)}"]`)].at(-1);
    if (!row?.parentElement) return;
    const around: Element[] = [];
    for (let el: Element | null = row.parentElement; el; el = el.parentElement) around.push(el);
    place.current = { row, index: [...row.parentElement.children].indexOf(row), around };
  }, [open, file]);

  // Removido, o arquivo sai da lista com o botão que abriu o menu: o foco vai para o arquivo que
  // ficou no lugar dele, ou para o último, e, com a lista vazia, para a área que a continha.
  function focusAfterRemoval() {
    const where = place.current;
    if (!where || where.row.isConnected) return true;
    const rows = [...(where.around[0].isConnected ? where.around[0].children : [])];
    const target =
      rows[Math.min(where.index, rows.length - 1)]?.querySelector<HTMLElement>('button') ??
      where.around.find(
        (el): el is HTMLElement =>
          el.isConnected && el instanceof HTMLElement && el.hasAttribute('tabindex'),
      );
    target?.scrollIntoView({ block: 'center' });
    return target ?? true;
  }

  function close() {
    if (remove.isPending) return;
    setJustificativa('');
    setInvalid(null);
    setFailure(null);
    onClose();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    const text = justificativa.trim();
    if (text.length < 5 || text.length > 500) {
      setInvalid('Explique a remoção em 5 a 500 caracteres.');
      return;
    }
    setInvalid(null);
    setFailure(null);
    try {
      await remove.mutateAsync({ id: file.id, justificativa: text });
      setJustificativa('');
      onClose();
      onRemoved(file);
    } catch (error) {
      setFailure(failureOf(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent finalFocus={focusAfterRemoval}>
        <DialogHeader>
          <DialogTitle>Remover arquivo</DialogTitle>
          <DialogDescription>
            {file?.nomeArquivo}: sai da lista e da contagem das metas; a remoção fica registrada com
            a justificativa.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(event) => void onSubmit(event)}>
          <FieldGroup>
            <Field data-invalid={Boolean(invalid)}>
              <FieldLabel htmlFor="justificativa-remocao">Justificativa</FieldLabel>
              <Textarea
                id="justificativa-remocao"
                value={justificativa}
                aria-invalid={Boolean(invalid)}
                aria-describedby={invalid ? 'justificativa-remocao-erro' : undefined}
                onChange={(event) => setJustificativa(event.target.value)}
              />
              {invalid && (
                <FieldError id="justificativa-remocao-erro" errors={[{ message: invalid }]} />
              )}
            </Field>
            {failure && (
              <p role="alert" className="text-sm text-destructive">
                {failure}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" variant="destructive" disabled={remove.isPending}>
                {remove.isPending ? 'Removendo…' : 'Remover arquivo'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
