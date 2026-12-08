'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DateField, MoneyField, TextField } from '@/components/form/fields';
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
import { dateSchema, moneySchema } from '@/lib/schemas';
import { useFreshInstrument, useSaveInstrument } from '@/queries/instrumentos';
import type { Instrument, InstrumentType, SavedInstrument } from '@/types/instrumentos';
import { INSTRUMENT_TYPES } from './format';

const TYPES = Object.keys(INSTRUMENT_TYPES) as InstrumentType[];
const DATE = dateSchema();
const TERM = z.object({ vigenciaInicio: DATE, vigenciaFim: DATE });

function optionalText(max: number, message: string) {
  return z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => value || null);
}

const schema = z
  .object({
    nome: optionalText(200, 'O nome tem no máximo 200 caracteres.'),
    codigo: optionalText(40, 'O código tem no máximo 40 caracteres.'),
    numeroInstrumento: optionalText(60, 'O número tem no máximo 60 caracteres.'),
    tipo: z.enum(TYPES, 'Escolha o tipo.'),
    orgaoConcedente: z
      .string()
      .trim()
      .min(1, 'Informe o órgão concedente.')
      .max(200, 'O órgão tem no máximo 200 caracteres.'),
    numeroProcesso: z
      .string()
      .trim()
      .min(1, 'Informe o processo SEI.')
      .max(100, 'O número tem no máximo 100 caracteres.'),
    valorGlobal: moneySchema('Informe o valor global.'),
    dataCelebracao: DATE,
    vigenciaInicio: DATE,
    vigenciaFim: DATE,
  })
  .refine((values) => values.vigenciaFim >= values.vigenciaInicio, {
    path: ['vigenciaFim'],
    message: 'O fim da vigência não pode ser anterior ao início.',
    when: (payload) => TERM.safeParse(payload.value).success,
  });

type FormValues = z.input<typeof schema>;

const EMPTY = {
  nome: '',
  codigo: '',
  numeroInstrumento: '',
  tipo: '',
  orgaoConcedente: '',
  numeroProcesso: '',
  valorGlobal: '',
  dataCelebracao: '',
  vigenciaInicio: '',
  vigenciaFim: '',
} as unknown as FormValues;

function valuesOf(instrument: Instrument | null): FormValues {
  if (!instrument) return EMPTY;
  return {
    nome: instrument.nome ?? '',
    codigo: instrument.codigo ?? '',
    numeroInstrumento: instrument.numeroInstrumento ?? '',
    tipo: instrument.tipo,
    orgaoConcedente: instrument.orgaoConcedente,
    numeroProcesso: instrument.numeroProcesso,
    valorGlobal: instrument.valorGlobal,
    dataCelebracao: instrument.dataCelebracao,
    vigenciaInicio: instrument.vigenciaInicio,
    vigenciaFim: instrument.vigenciaFim,
  };
}

function failureOf(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível falar com o servidor. Tente de novo.';
  if (error.status === 409 || error.status === 400) return error.message;
  if (error.status === 403) return 'Só a Presidência e Gestão de Projetos cadastra projetos.';
  return 'Não foi possível salvar. Tente de novo.';
}

export function InstrumentFormDialog({
  open,
  instrument,
  onClose,
  onSaved,
  focusField,
}: {
  open: boolean;
  instrument: Instrument | null;
  onClose: () => void;
  onSaved: (result: SavedInstrument) => void;
  /** Campo que recebe o foco ao abrir, quando se vem completar um dado que falta. */
  focusField?: keyof FormValues;
}) {
  const popup = useRef<HTMLDivElement>(null);
  const save = useSaveInstrument();
  const freshInstrument = useFreshInstrument();
  const [failure, setFailure] = useState<string | null>(null);
  const [current, setCurrent] = useState<Instrument | null>(null);
  const editing = current ?? instrument;
  const form = useForm<FormValues, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (open) form.reset(valuesOf(instrument));
  }, [open, instrument, form]);

  function close() {
    setFailure(null);
    setCurrent(null);
    onClose();
  }

  async function reloadAfterConflict(id: string) {
    const fresh = await freshInstrument(id).catch(() => null);
    if (!fresh) {
      setFailure('O projeto não foi encontrado. Feche e confira a lista.');
      return;
    }
    setCurrent(fresh);
    form.reset(valuesOf(fresh));
    setFailure(
      'Outra pessoa alterou este projeto. Os campos mostram a versão atual: refaça a sua alteração e salve de novo.',
    );
  }

  async function onValid(data: z.output<typeof schema>) {
    try {
      const result = await save.mutateAsync({
        id: editing?.id,
        versao: editing?.versao,
        data,
      });
      close();
      onSaved(result);
    } catch (error) {
      if (editing && error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
        await reloadAfterConflict(editing.id);
        return;
      }
      if (error instanceof ApiError && error.code === 'INSTRUMENT_CODE_TAKEN') {
        form.setError(
          'codigo',
          {
            type: 'server',
            message: 'Já existe um projeto com este código. Informe outro código.',
          },
          { shouldFocus: true },
        );
        return;
      }
      setFailure(failureOf(error));
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    setFailure(null);
    return form.handleSubmit(onValid)(event);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !form.formState.isSubmitting && close()}>
      <DialogContent
        ref={popup}
        initialFocus={
          focusField
            ? () => popup.current?.querySelector<HTMLElement>(`#${focusField}`) ?? true
            : undefined
        }
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>{instrument ? 'Editar projeto' : 'Novo projeto'}</DialogTitle>
          <DialogDescription>
            Projeto financiado e o instrumento que o celebra com o poder público, como consta do
            documento.
          </DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={onSubmit}>
          <FieldGroup>
            <TextField control={form.control} name="nome" label="Nome" autoComplete="off" />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                control={form.control}
                name="codigo"
                label="Código do Instituto"
                description="Como o Instituto chama o projeto, por exemplo INS 061."
                autoComplete="off"
              />
              <TextField
                control={form.control}
                name="numeroInstrumento"
                label="Número do instrumento"
                autoComplete="off"
              />
            </div>
            <FormField name="tipo" label="Tipo de instrumento" control={form.control}>
              {(props) => (
                <NativeSelect {...props}>
                  <NativeSelectOption value="" disabled>
                    Escolha o tipo
                  </NativeSelectOption>
                  {TYPES.map((tipo) => (
                    <NativeSelectOption key={tipo} value={tipo}>
                      {INSTRUMENT_TYPES[tipo]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </FormField>
            <TextField
              control={form.control}
              name="orgaoConcedente"
              label="Órgão concedente"
              autoComplete="off"
            />
            <TextField
              control={form.control}
              name="numeroProcesso"
              label="Processo SEI"
              autoComplete="off"
            />
            <MoneyField control={form.control} name="valorGlobal" label="Valor global" />
            <div className="grid gap-4 sm:grid-cols-3">
              <DateField control={form.control} name="dataCelebracao" label="Data de celebração" />
              <DateField control={form.control} name="vigenciaInicio" label="Início da vigência" />
              <DateField control={form.control} name="vigenciaFim" label="Fim da vigência" />
            </div>
            {failure && (
              <p role="alert" className="text-sm text-destructive">
                {failure}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Salvando…' : 'Salvar projeto'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
