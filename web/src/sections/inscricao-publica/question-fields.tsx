import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import type { z } from 'zod';
import { FormField } from '@/components/form-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ISO_DATE } from '@/lib/schemas';
import type { PerguntaPublica, RespostaValor } from '@/types/perguntas';

/** Rascunho da resposta no formulário; `null` é sim ou não ainda sem escolha. */
export type AnswerDraft = string | string[] | boolean | null;

export type AnswerDrafts = Record<string, AnswerDraft>;

const MAX_LENGTH = { TEXTO_CURTO: 200, TEXTO_LONGO: 2000 } as const;

/** Chave do campo no formulário: o id da pergunta sem hífens, para não virar caminho de lista. */
export function answerKey(perguntaId: string): string {
  return `q${perguntaId.replace(/-/g, '')}`;
}

function isRealDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function isEmpty(value: AnswerDraft | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (Array.isArray(value)) return value.length === 0;
  return typeof value === 'string' && value.trim() === '';
}

function requiredMessage(pergunta: PerguntaPublica): string {
  if (pergunta.tipo === 'ESCOLHA_UNICA') return 'Escolha uma opção.';
  if (pergunta.tipo === 'MULTIPLA') return 'Escolha pelo menos uma opção.';
  if (pergunta.tipo === 'SIM_NAO') return 'Responda sim ou não.';
  return 'Responda a esta pergunta.';
}

/** Regras das respostas, pelo tipo de cada pergunta; os erros ficam no campo de cada uma. */
export function answersRule(perguntas: readonly PerguntaPublica[]) {
  return (values: { respostas: AnswerDrafts }, ctx: z.RefinementCtx) => {
    for (const pergunta of perguntas) {
      const key = answerKey(pergunta.id);
      const value = values.respostas[key];
      const issue = (message: string) =>
        ctx.addIssue({ code: 'custom', path: ['respostas', key], message });
      if (isEmpty(value)) {
        if (pergunta.obrigatoria) issue(requiredMessage(pergunta));
        continue;
      }
      if (pergunta.tipo === 'TEXTO_CURTO' || pergunta.tipo === 'TEXTO_LONGO') {
        const max = MAX_LENGTH[pergunta.tipo];
        if (String(value).trim().length > max) {
          issue(`Use no máximo ${max.toLocaleString('pt-BR')} caracteres.`);
        }
      }
      if (pergunta.tipo === 'DATA' && !isRealDate(String(value))) {
        issue('Informe uma data que existe.');
      }
    }
  };
}

/** Só as perguntas respondidas, pelo id; texto vazio, lista vazia e sem escolha não vão. */
export function answersOf(
  perguntas: readonly PerguntaPublica[] | undefined,
  drafts: AnswerDrafts,
): Record<string, RespostaValor> | undefined {
  const answers: Record<string, RespostaValor> = {};
  for (const pergunta of perguntas ?? []) {
    const value = drafts[answerKey(pergunta.id)];
    if (value === undefined || value === null || isEmpty(value)) continue;
    answers[pergunta.id] = typeof value === 'string' ? value.trim() : value;
  }
  return Object.keys(answers).length > 0 ? answers : undefined;
}

function Purpose({ id, pergunta }: { id: string; pergunta: PerguntaPublica }) {
  return (
    <p id={id} className="text-sm text-muted-foreground">
      {pergunta.finalidade}
    </p>
  );
}

function ChoiceField<T extends FieldValues>({
  pergunta,
  name,
  control,
}: {
  pergunta: PerguntaPublica;
  name: Path<T>;
  control: Control<T>;
}) {
  const multiple = pergunta.tipo === 'MULTIPLA';
  const options =
    pergunta.tipo === 'SIM_NAO'
      ? [
          { label: 'Sim', value: true },
          { label: 'Não', value: false },
        ]
      : pergunta.opcoes.map((option) => ({ label: option, value: option }));
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const selected = field.value as AnswerDraft;
        const describedBy = [`${name}-finalidade`, fieldState.error && `${name}-erro`]
          .filter(Boolean)
          .join(' ');
        return (
          <fieldset
            className="flex flex-col gap-2"
            aria-describedby={describedBy}
            aria-invalid={fieldState.invalid || undefined}
          >
            <legend className="mb-1 text-sm font-medium">
              {pergunta.texto}
              {!pergunta.obrigatoria && (
                <span className="font-normal text-muted-foreground"> (opcional)</span>
              )}
            </legend>
            <Purpose id={`${name}-finalidade`} pergunta={pergunta} />
            {options.map((option, index) => {
              const checked = multiple
                ? Array.isArray(selected) && selected.includes(option.value as string)
                : selected === option.value;
              return (
                <label
                  key={String(option.value)}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-input p-3 text-sm"
                >
                  <input
                    ref={index === 0 ? field.ref : undefined}
                    type={multiple ? 'checkbox' : 'radio'}
                    name={name}
                    checked={checked}
                    onBlur={field.onBlur}
                    onChange={(event) => {
                      if (!multiple) return field.onChange(option.value);
                      const current = Array.isArray(selected) ? selected : [];
                      field.onChange(
                        event.target.checked
                          ? [...current, option.value as string]
                          : current.filter((item) => item !== option.value),
                      );
                    }}
                    className="size-5 shrink-0 accent-primary"
                  />
                  <span>{option.label}</span>
                </label>
              );
            })}
            {fieldState.error && (
              <p id={`${name}-erro`} className="text-sm text-destructive">
                {fieldState.error.message}
              </p>
            )}
          </fieldset>
        );
      }}
    />
  );
}

function labelOf(pergunta: PerguntaPublica): string {
  return pergunta.obrigatoria ? pergunta.texto : `${pergunta.texto} (opcional)`;
}

/** As perguntas próprias da atividade, com a finalidade de cada uma à vista de quem responde. */
export function QuestionFields<T extends FieldValues>({
  perguntas,
  control,
}: {
  perguntas: readonly PerguntaPublica[] | undefined;
  control: Control<T>;
}) {
  if (!perguntas?.length) return null;
  return (
    <section aria-labelledby="perguntas-atividade" className="flex flex-col gap-4">
      <h2 id="perguntas-atividade" className="text-sm font-medium">
        Perguntas desta atividade
      </h2>
      {perguntas.map((pergunta) => {
        const name = `respostas.${answerKey(pergunta.id)}` as Path<T>;
        if (
          pergunta.tipo === 'ESCOLHA_UNICA' ||
          pergunta.tipo === 'MULTIPLA' ||
          pergunta.tipo === 'SIM_NAO'
        ) {
          return (
            <ChoiceField key={pergunta.id} pergunta={pergunta} name={name} control={control} />
          );
        }
        return (
          <FormField
            key={pergunta.id}
            name={name}
            label={labelOf(pergunta)}
            description={pergunta.finalidade}
            control={control}
          >
            {(props) =>
              pergunta.tipo === 'TEXTO_LONGO' ? (
                <Textarea {...props} rows={4} value={(props.value as string | null) ?? ''} />
              ) : (
                <Input
                  {...props}
                  value={(props.value as string | null) ?? ''}
                  type={pergunta.tipo === 'DATA' ? 'date' : 'text'}
                  maxLength={pergunta.tipo === 'TEXTO_CURTO' ? 200 : undefined}
                />
              )
            }
          </FormField>
        );
      })}
    </section>
  );
}
