'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState, type FormEvent } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { FormField } from '@/components/form-field';
import { DateField } from '@/components/form/fields';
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
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api';
import { todayInBrasilia } from '@/lib/br';
import { dateSchema } from '@/lib/schemas';
import { useUploadProjectFile } from '@/queries/arquivos';
import type { Activity } from '@/types/atividades';
import { PASTAS, type Pasta, type ProjectFile } from '@/types/arquivos';
import type { Goal } from '@/types/metas';
import { goalNumber } from '../metas/goal-tree';
import { FILE_ACCEPT, PASTA_LABEL, fileProblem } from './format';

const schema = z.object({
  arquivo: z
    .custom<File | null>()
    .refine((file) => file instanceof File, 'Escolha o arquivo.')
    .superRefine((file, ctx) => {
      const problem = file instanceof File ? fileProblem(file) : null;
      if (problem) ctx.addIssue({ code: 'custom', message: problem });
    }),
  pasta: z.enum(PASTAS, { message: 'Escolha a pasta.' }),
  dataReferencia: dateSchema('Informe a data de referência.'),
  descricao: z
    .string()
    .trim()
    .min(1, 'Descreva o arquivo.')
    .max(500, 'A descrição tem no máximo 500 caracteres.'),
  metaIds: z.array(z.string()),
  atividadeId: z.string(),
});

type FormValues = z.input<typeof schema>;

function failureOf(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível enviar o arquivo. Tente de novo.';
  if (error.status === 415) return 'O arquivo precisa ser PDF, DOCX, JPG ou PNG.';
  if (error.status === 413) return 'O arquivo passa de 20 MB.';
  if ([400, 403, 404, 409].includes(error.status)) return error.message;
  return 'Não foi possível enviar o arquivo. Tente de novo.';
}

export interface UploadDefaults {
  pasta: Pasta;
  metaId?: string;
}

export function FileUploadDialog({
  open,
  projectId,
  folders,
  goals,
  activities,
  defaults,
  onClose,
  onSent,
}: {
  open: boolean;
  projectId: string;
  /** Pastas em que o perfil pode enviar. */
  folders: Pasta[];
  goals: Goal[];
  activities: Activity[];
  defaults: UploadDefaults | null;
  onClose: () => void;
  onSent: (file: ProjectFile) => void;
}) {
  const upload = useUploadProjectFile(projectId);
  const [failure, setFailure] = useState<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      arquivo: null,
      pasta: 'EXECUCAO_TECNICA',
      dataReferencia: '',
      descricao: '',
      metaIds: [],
      atividadeId: '',
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        arquivo: null,
        pasta: defaults?.pasta ?? 'EXECUCAO_TECNICA',
        dataReferencia: todayInBrasilia(),
        descricao: '',
        metaIds: defaults?.metaId ? [defaults.metaId] : [],
        atividadeId: '',
      });
    }
  }, [open, defaults, form]);

  function close() {
    setFailure(null);
    onClose();
  }

  async function onValid(values: FormValues) {
    try {
      const sent = await upload.mutateAsync({
        arquivo: values.arquivo as File,
        pasta: values.pasta as Pasta,
        dataReferencia: values.dataReferencia,
        descricao: values.descricao.trim(),
        metaIds: values.metaIds,
        ...(values.atividadeId && { atividadeId: values.atividadeId }),
      });
      close();
      onSent(sent);
    } catch (error) {
      setFailure(failureOf(error));
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    setFailure(null);
    return form.handleSubmit(onValid)(event);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !form.formState.isSubmitting && close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Enviar arquivo</DialogTitle>
          <DialogDescription>PDF, DOCX, JPG ou PNG, com até 20 MB.</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={onSubmit}>
          <FieldGroup>
            <FormField name="arquivo" label="Arquivo" control={form.control}>
              {(props) => (
                <Input
                  id={props.id}
                  name={props.name}
                  ref={props.ref}
                  onBlur={props.onBlur}
                  aria-invalid={props['aria-invalid']}
                  aria-describedby={props['aria-describedby']}
                  type="file"
                  accept={FILE_ACCEPT}
                  onChange={(event) => props.onChange(event.target.files?.[0] ?? null)}
                />
              )}
            </FormField>
            <FormField name="pasta" label="Pasta" control={form.control}>
              {(props) => (
                <NativeSelect {...props}>
                  {folders.map((pasta) => (
                    <NativeSelectOption key={pasta} value={pasta}>
                      {PASTA_LABEL[pasta]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </FormField>
            <DateField
              control={form.control}
              name="dataReferencia"
              label="Data de referência"
              description="A data do fato que o arquivo comprova; a lista segue esta data."
            />
            <FormField name="descricao" label="Descrição" control={form.control}>
              {(props) => <Textarea {...props} />}
            </FormField>
            {goals.length > 0 && (
              <Controller
                control={form.control}
                name="metaIds"
                render={({ field }) => (
                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-2 text-sm font-medium">
                      Metas comprovadas (opcional)
                    </legend>
                    {goals.map((goal) => (
                      <label key={goal.id} className="flex min-h-10 items-start gap-3 text-sm">
                        <input
                          type="checkbox"
                          className="mt-0.5 size-4 accent-primary"
                          checked={field.value.includes(goal.id)}
                          onChange={(event) =>
                            field.onChange(
                              event.target.checked
                                ? [...field.value, goal.id]
                                : field.value.filter((id) => id !== goal.id),
                            )
                          }
                        />
                        <span>
                          {goalNumber(goal)} · {goal.objetivo}
                        </span>
                      </label>
                    ))}
                  </fieldset>
                )}
              />
            )}
            {activities.length > 0 && (
              <FormField name="atividadeId" label="Atividade (opcional)" control={form.control}>
                {(props) => (
                  <NativeSelect {...props}>
                    <NativeSelectOption value="">Nenhuma</NativeSelectOption>
                    {activities.map((activity) => (
                      <NativeSelectOption key={activity.id} value={activity.id}>
                        {activity.titulo}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
            )}
            {failure && (
              <p role="alert" className="text-sm text-destructive">
                {failure}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Enviando…' : 'Enviar arquivo'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
