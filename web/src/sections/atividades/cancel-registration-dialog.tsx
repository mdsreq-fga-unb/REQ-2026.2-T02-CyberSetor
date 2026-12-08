'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DateField } from '@/components/form/fields';
import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FieldGroup } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { ApiError } from '@/lib/api';
import { todayInBrasilia } from '@/lib/br';
import { dateSchema } from '@/lib/schemas';
import { useCancelRegistration } from '@/queries/inscricoes';
import type { RegisteredPerson } from '@/types/inscricoes';
import { CANAIS_PEDIDO } from '@/types/participantes';
import { CANAL_LABEL } from '../participantes/format';

const schema = z.object({
  canal: z.enum(CANAIS_PEDIDO, { message: 'Escolha o canal do pedido.' }),
  pedidoEm: dateSchema('Informe a data do pedido.', {
    notFuture: 'A data não pode ser no futuro.',
  }),
});

type FormValues = z.input<typeof schema>;

const FAILURE_BY_CODE: Record<string, string> = {
  INVALID_REQUEST_DATE:
    'Confira a data do pedido: ela não pode ser futura nem anterior à inscrição.',
  ALREADY_CANCELLED: 'Esta inscrição já foi cancelada. Atualize a lista.',
  INSTRUMENT_INACTIVE: 'O projeto está inativo e não altera inscrições.',
  REGISTRATION_NOT_OPENED: 'A inscrição desta atividade ainda não foi aberta.',
};

function failureOf(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível falar com o servidor. Tente de novo.';
  const known = FAILURE_BY_CODE[error.code];
  if (known) return known;
  if (error.status === 403) return 'O seu perfil não tem permissão para cancelar a inscrição.';
  if (error.status === 404) return 'A inscrição não foi encontrada. Atualize a lista.';
  return 'Não foi possível cancelar a inscrição. Tente de novo.';
}

const VACANCY_OUTCOME: Record<'espera' | 'escolha' | 'livre', (nome: string) => string> = {
  espera: (nome) => `A vaga de ${nome} passa para a primeira da lista de espera.`,
  escolha: (nome) =>
    `A vaga de ${nome} fica livre para a Gestão ou o Núcleo confirmar alguém da lista de espera.`,
  livre: (nome) => `A vaga de ${nome} fica livre para uma nova inscrição.`,
};

/** Cancelamento ou desistência pedido pela pessoa, com a data e o canal do pedido (HU-07c). */
export function CancelRegistrationDialog({
  activityId,
  person,
  vacancyGoesTo,
  onClose,
  onCancelled,
}: {
  activityId: string;
  person: RegisteredPerson | null;
  /**
   * Destino da vaga confirmada que se libera: a primeira da espera (promoção automática), a escolha
   * da Gestão ou do Núcleo entre quem espera, ou vaga livre no formulário quando ninguém espera.
   */
  vacancyGoesTo: 'espera' | 'escolha' | 'livre';
  onClose: () => void;
  onCancelled: (person: RegisteredPerson) => void;
}) {
  const cancel = useCancelRegistration(activityId);
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (person) {
      form.reset({ canal: '' as FormValues['canal'], pedidoEm: todayInBrasilia() });
    }
  }, [person, form]);

  function close() {
    setFailure(null);
    onClose();
  }

  async function onValid(values: FormValues) {
    if (!person) return;
    try {
      await cancel.mutateAsync({ inscricaoId: person.id, data: values });
      close();
      onCancelled(person);
    } catch (error) {
      setFailure(failureOf(error));
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    setFailure(null);
    return form.handleSubmit(onValid)(event);
  }

  const control = form.control;
  const submitting = form.formState.isSubmitting;
  const name = person?.nome ?? 'A pessoa';
  const outcome =
    person?.situacao !== 'CONFIRMADA'
      ? `${name} sai da lista de espera.`
      : VACANCY_OUTCOME[vacancyGoesTo](name);

  return (
    <Dialog open={person !== null} onOpenChange={(next) => !next && !submitting && close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cancelar inscrição</DialogTitle>
          <DialogDescription>{outcome} O cancelamento não pode ser desfeito.</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={onSubmit}>
          <FieldGroup>
            <FormField control={control} name="canal" label="Canal do pedido">
              {(props) => (
                <NativeSelect {...props} value={props.value ?? ''}>
                  <NativeSelectOption value="" disabled>
                    Escolha o canal
                  </NativeSelectOption>
                  {CANAIS_PEDIDO.map((canal) => (
                    <NativeSelectOption key={canal} value={canal}>
                      {CANAL_LABEL[canal]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </FormField>
            <DateField control={control} name="pedidoEm" label="Data do pedido" notFuture />
            {failure && (
              <p role="alert" className="text-sm text-destructive">
                {failure}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close} disabled={submitting}>
                Voltar
              </Button>
              <Button type="submit" variant="destructive" disabled={submitting}>
                {submitting ? 'Cancelando…' : 'Cancelar inscrição'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
