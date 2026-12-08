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
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api';
import { useChangeInstrumentSituation } from '@/queries/instrumentos';
import type { Instrument, InstrumentSituation } from '@/types/instrumentos';
import { INSTRUMENT_SITUATIONS, instrumentName } from './format';

const OPTIONS = Object.keys(INSTRUMENT_SITUATIONS) as InstrumentSituation[];

function failureOf(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível falar com o servidor. Tente de novo.';
  if (error.code === 'VERSION_CONFLICT') {
    return 'Outra pessoa alterou este projeto. Feche, confira a situação atual e tente de novo.';
  }
  if (error.status === 403) {
    return 'Só a Presidência e Gestão de Projetos, a Captação e a Administração do sistema mudam a situação.';
  }
  if ([400, 404, 409].includes(error.status)) return error.message;
  return 'Não foi possível salvar. Tente de novo.';
}

export function InstrumentSituationDialog({
  open,
  instrument,
  onClose,
  onChanged,
}: {
  open: boolean;
  instrument: Instrument | null;
  onClose: () => void;
  onChanged: (instrument: Instrument) => void;
}) {
  const change = useChangeInstrumentSituation();
  const [situacao, setSituacao] = useState<InstrumentSituation | null>(null);
  const [observacao, setObservacao] = useState<string | null>(null);
  const [previsao, setPrevisao] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const currentSituation = situacao ?? instrument?.situacao ?? 'EM_EXECUCAO';
  const currentNote = observacao ?? instrument?.situacaoObservacao ?? '';
  const currentForecast = previsao ?? instrument?.situacaoPrevisao ?? '';

  function close() {
    setSituacao(null);
    setObservacao(null);
    setPrevisao(null);
    setFailure(null);
    onClose();
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!instrument) return;
    setFailure(null);
    try {
      const updated = await change.mutateAsync({
        instrument,
        data: {
          situacao: currentSituation,
          observacao: currentNote.trim() || null,
          previsao: currentForecast || null,
        },
      });
      close();
      onChanged(updated);
    } catch (error) {
      setFailure(failureOf(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !change.isPending && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mudar situação</DialogTitle>
          <DialogDescription>{instrument && instrumentName(instrument)}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={onSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="situacao-projeto">Situação</FieldLabel>
              <NativeSelect
                id="situacao-projeto"
                value={currentSituation}
                onChange={(event) => setSituacao(event.target.value as InstrumentSituation)}
              >
                {OPTIONS.map((option) => (
                  <NativeSelectOption key={option} value={option}>
                    {INSTRUMENT_SITUATIONS[option]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor="situacao-observacao">Observação</FieldLabel>
              <Textarea
                id="situacao-observacao"
                value={currentNote}
                maxLength={500}
                aria-describedby="situacao-observacao-ajuda"
                onChange={(event) => setObservacao(event.target.value)}
              />
              <FieldDescription id="situacao-observacao-ajuda">
                Opcional. O que trava ou o que se espera para seguir.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="situacao-previsao">Previsão</FieldLabel>
              <Input
                id="situacao-previsao"
                type="date"
                value={currentForecast}
                aria-describedby="situacao-previsao-ajuda"
                onChange={(event) => setPrevisao(event.target.value)}
              />
              <FieldDescription id="situacao-previsao-ajuda">
                Opcional. Quando se espera a mudança.
              </FieldDescription>
            </Field>
            {failure && (
              <p role="alert" className="text-sm text-destructive">
                {failure}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={change.isPending}>
                {change.isPending ? 'Salvando…' : 'Salvar situação'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
