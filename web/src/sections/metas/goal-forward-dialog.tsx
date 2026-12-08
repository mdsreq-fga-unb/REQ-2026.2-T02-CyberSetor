'use client';

import { useState, type ComponentProps, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { ApiError } from '@/lib/api';
import { useSectors } from '@/queries/setores';
import type { Goal } from '@/types/metas';
import { useForwardGoal } from './goal-queries';
import { goalLabel } from './goal-tree';

function failureOf(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível falar com o servidor. Tente de novo.';
  if (error.status === 403) return 'O seu perfil não encaminha esta meta.';
  if (error.code === 'INVALID_SECTOR') {
    return 'A equipe escolhida não está mais ativa. Escolha outra equipe.';
  }
  if (error.code === 'INSTRUMENT_INACTIVE') return 'O projeto está inativo e não encaminha metas.';
  if (error.status === 404) return 'A meta não foi encontrada. Feche e confira a lista.';
  return 'Não foi possível encaminhar. Tente de novo.';
}

export function GoalForwardDialog({
  open,
  projectId,
  goal,
  onClose,
  onForwarded,
  onConflict,
  finalFocus,
}: {
  open: boolean;
  projectId: string;
  goal: Goal | null;
  onClose: () => void;
  onForwarded: (goal: Goal) => void;
  onConflict: (goal: Goal) => void;
  finalFocus?: ComponentProps<typeof DialogContent>['finalFocus'];
}) {
  const sectors = useSectors(open);
  const forward = useForwardGoal(projectId);
  const [chosen, setChosen] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const options = sectors.data?.filter((sector) => sector.ativo && sector.id !== goal?.setor?.id);
  const setorId = chosen ?? options?.[0]?.id ?? '';

  function close() {
    setChosen(null);
    setFailure(null);
    onClose();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!goal || !setorId) return;
    setFailure(null);
    try {
      const updated = await forward.mutateAsync({ goal, setorId });
      close();
      onForwarded(updated);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
        close();
        onConflict(goal);
        return;
      }
      setFailure(failureOf(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !forward.isPending && close()}>
      <DialogContent finalFocus={finalFocus}>
        <DialogHeader>
          <DialogTitle>Encaminhar a {goal ? goalLabel(goal).toLowerCase() : 'meta'}</DialogTitle>
          <DialogDescription>{goal?.objetivo}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={onSubmit}>
          <FieldGroup>
            {sectors.error && !sectors.data ? (
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar as equipes. Tente de novo.
              </p>
            ) : options?.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Não há outra equipe ativa para receber a meta.
              </p>
            ) : (
              <Field>
                <FieldLabel htmlFor="encaminhar-equipe">Equipe</FieldLabel>
                <NativeSelect
                  id="encaminhar-equipe"
                  value={setorId}
                  disabled={!options}
                  aria-describedby="encaminhar-equipe-ajuda"
                  onChange={(event) => setChosen(event.target.value)}
                >
                  {options?.map((sector) => (
                    <NativeSelectOption key={sector.id} value={sector.id}>
                      {sector.nome}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
                <FieldDescription id="encaminhar-equipe-ajuda">
                  {goal?.setor ? `Hoje com ${goal.setor.nome}.` : 'Hoje sem equipe.'}
                </FieldDescription>
              </Field>
            )}
            {failure && (
              <p role="alert" className="text-sm text-destructive">
                {failure}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={forward.isPending || !setorId}>
                {forward.isPending ? 'Encaminhando…' : 'Encaminhar'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
