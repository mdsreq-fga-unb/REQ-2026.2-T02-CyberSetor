'use client';

import { useState, type FormEvent } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api';
import { useAddSteps } from '@/queries/metas';
import type { Goal } from '@/types/metas';
import { goalNumber, pastedSteps } from './goal-tree';

const MAX_STEPS = 50;

function failureOf(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível falar com o servidor. Tente de novo.';
  if (error.status === 403) return 'Só a Presidência e Gestão de Projetos cadastra etapas.';
  if (error.code === 'STEPS_EMPTY') return 'Cole ao menos uma linha com o texto da etapa.';
  if (error.code === 'STEP_CANNOT_HAVE_STEPS') {
    return 'Uma etapa não recebe etapas: cole as novas etapas na meta.';
  }
  if (error.code === 'GOAL_HAS_RESULTS') {
    return 'A meta já tem resultado registrado e não pode ser dividida em etapas.';
  }
  if (error.code === 'INSTRUMENT_INACTIVE') return 'O projeto está inativo e não recebe etapas.';
  if (error.status === 404) return 'A meta não foi encontrada. Feche e confira a lista.';
  return 'Não foi possível salvar. Tente de novo.';
}

export function GoalStepsDialog({
  open,
  projectId,
  goal,
  stepCount,
  onClose,
  onAdded,
}: {
  open: boolean;
  projectId: string;
  goal: Goal | null;
  stepCount: number;
  onClose: () => void;
  onAdded: (steps: Goal[]) => void;
}) {
  const add = useAddSteps(projectId);
  const [text, setText] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const lines = pastedSteps(text);
  const number = goal ? goalNumber(goal) : '';
  const tooMany = lines.length > MAX_STEPS;

  function close() {
    setText('');
    setFailure(null);
    onClose();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!goal || tooMany) return;
    if (lines.length === 0) {
      setFailure('Cole ao menos uma linha com o texto da etapa.');
      return;
    }
    setFailure(null);
    try {
      const created = await add.mutateAsync({ goal, linhas: lines });
      close();
      onAdded(created);
    } catch (error) {
      setFailure(failureOf(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !add.isPending && close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Colar etapas na meta {number}</DialogTitle>
          <DialogDescription>{goal?.objetivo}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={onSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="etapas-coladas">Etapas, uma por linha</FieldLabel>
              <Textarea
                id="etapas-coladas"
                rows={6}
                value={text}
                aria-describedby="etapas-coladas-ajuda"
                placeholder={
                  'Etapa 1.1 - Preparação do desfile\nEtapa 1.2 - Desfile de encerramento'
                }
                onChange={(event) => {
                  setText(event.target.value);
                  setFailure(null);
                }}
              />
              <FieldDescription id="etapas-coladas-ajuda">
                Pode copiar do quadro de etapas do plano assinado: o número do começo da linha
                (&ldquo;Etapa 1.3 -&rdquo;, &ldquo;1.3)&rdquo;, &ldquo;1.3:&rdquo;) sai, e a
                numeração segue a ordem.
              </FieldDescription>
            </Field>
            {lines.length > 0 && (
              <section aria-labelledby="etapas-previa" className="flex flex-col gap-2">
                <h3 id="etapas-previa" className="text-sm font-semibold">
                  {lines.length === 1 ? 'Vai criar 1 etapa' : `Vai criar ${lines.length} etapas`}
                </h3>
                <ol className="divide-y rounded-lg border text-sm">
                  {lines.map((line, index) => (
                    <li key={`${index}-${line}`} className="flex gap-3 px-3 py-2">
                      <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
                        {number}.{stepCount + index + 1}
                      </span>
                      <span className="min-w-0 break-words">{line}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {tooMany && (
              <p role="alert" className="text-sm text-destructive">
                Cole no máximo {MAX_STEPS} etapas por vez.
              </p>
            )}
            {failure && (
              <p role="alert" className="text-sm text-destructive">
                {failure}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={add.isPending || tooMany}>
                {add.isPending ? 'Salvando…' : 'Criar etapas'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
