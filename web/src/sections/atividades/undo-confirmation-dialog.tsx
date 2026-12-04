'use client';

import { useState, type ComponentProps } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ApiError } from '@/lib/api';
import type { RegisteredPerson } from '@/types/inscricoes';

function failureOf(error: unknown): string {
  if (error instanceof ApiError && [403, 404, 409].includes(error.status)) return error.message;
  return 'Não foi possível desfazer a confirmação. Tente de novo.';
}

export function UndoConfirmationDialog({
  open,
  person,
  onConfirm,
  onClose,
  finalFocus,
}: {
  open: boolean;
  person: RegisteredPerson | null;
  onConfirm: (person: RegisteredPerson) => Promise<void>;
  onClose: () => void;
  finalFocus?: ComponentProps<typeof AlertDialogContent>['finalFocus'];
}) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  function close() {
    if (busy) return;
    setFailure(null);
    onClose();
  }

  async function confirm() {
    if (!person) return;
    setBusy(true);
    setFailure(null);
    try {
      await onConfirm(person);
    } catch (error) {
      setFailure(failureOf(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && close()}>
      <AlertDialogContent finalFocus={finalFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>Desfazer confirmação</AlertDialogTitle>
          <AlertDialogDescription>
            {person?.nome} volta a aguardar confirmação, na ordem de chegada, e a vaga fica livre.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {failure && (
          <p role="alert" className="text-sm text-destructive">
            {failure}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={busy} onClick={confirm}>
            {busy ? 'Aguarde…' : 'Desfazer confirmação'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
