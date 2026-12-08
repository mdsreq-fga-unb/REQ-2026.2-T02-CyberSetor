'use client';

import { ArrowDownIcon, ArrowUpIcon, PlusIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Switch } from '@/components/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  TIPOS_PERGUNTA,
  type CreateQuestionInput,
  type Pergunta,
  type TipoPergunta,
} from '@/types/perguntas';

export const QUESTION_LIMIT = 10;
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 8;

export const TIPO_LABEL: Record<TipoPergunta, string> = {
  TEXTO_CURTO: 'Resposta curta',
  TEXTO_LONGO: 'Parágrafo',
  ESCOLHA_UNICA: 'Escolha única',
  MULTIPLA: 'Várias escolhas',
  DATA: 'Data',
  SIM_NAO: 'Sim ou não',
};

export function hasOptions(tipo: TipoPergunta): boolean {
  return tipo === 'ESCOLHA_UNICA' || tipo === 'MULTIPLA';
}

/** Resultado de uma ação: nada quando deu certo, ou a mensagem para mostrar. */
type Outcome = Promise<string | void>;

interface Draft {
  id: string | null;
  tipo: TipoPergunta;
  texto: string;
  finalidade: string;
  obrigatoria: boolean;
  opcoes: string[];
}

type DraftErrors = Partial<Record<'texto' | 'finalidade' | 'opcoes', string>>;

const EMPTY_DRAFT: Draft = {
  id: null,
  tipo: 'TEXTO_CURTO',
  texto: '',
  finalidade: '',
  obrigatoria: false,
  opcoes: ['', ''],
};

function draftOf(question: Pergunta): Draft {
  return {
    id: question.id,
    tipo: question.tipo,
    texto: question.texto,
    finalidade: question.finalidade,
    obrigatoria: question.obrigatoria,
    opcoes: question.opcoes.length ? [...question.opcoes] : ['', ''],
  };
}

const normalized = (text: string) => text.trim().toLocaleLowerCase('pt-BR');

export function validateDraft(draft: Draft, others: readonly Pergunta[]): DraftErrors {
  const errors: DraftErrors = {};
  const texto = draft.texto.trim();
  if (texto.length < 3) errors.texto = 'Escreva a pergunta, com pelo menos 3 caracteres.';
  else if (texto.length > 200) errors.texto = 'A pergunta tem no máximo 200 caracteres.';
  else if (others.some((q) => q.id !== draft.id && normalized(q.texto) === normalized(texto))) {
    errors.texto = 'Já existe uma pergunta com este texto.';
  }
  const finalidade = draft.finalidade.trim();
  if (finalidade.length < 3) errors.finalidade = 'Diga para que serve a pergunta.';
  else if (finalidade.length > 300) errors.finalidade = 'Use no máximo 300 caracteres.';
  if (hasOptions(draft.tipo)) {
    const options = draft.opcoes.map((option) => option.trim());
    if (options.some((option) => option === '')) errors.opcoes = 'Preencha todas as opções.';
    else if (options.some((option) => option.length > 100)) {
      errors.opcoes = 'Cada opção tem no máximo 100 caracteres.';
    } else if (new Set(options.map(normalized)).size !== options.length) {
      errors.opcoes = 'As opções não podem se repetir.';
    } else if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) {
      errors.opcoes = `Use de ${MIN_OPTIONS} a ${MAX_OPTIONS} opções.`;
    }
  }
  return errors;
}

export function inputOf(draft: Draft): CreateQuestionInput {
  return {
    tipo: draft.tipo,
    texto: draft.texto.trim(),
    finalidade: draft.finalidade.trim(),
    obrigatoria: draft.obrigatoria,
    opcoes: hasOptions(draft.tipo) ? draft.opcoes.map((option) => option.trim()) : [],
  };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="text-sm text-destructive">
      {message}
    </p>
  ) : null;
}

function QuestionForm({
  initial,
  others,
  onSubmit,
  onCancel,
}: {
  initial: Draft;
  others: readonly Pergunta[];
  onSubmit: (input: CreateQuestionInput) => Outcome;
  onCancel: () => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const firstField = useRef<HTMLSelectElement>(null);
  const title = initial.id ? 'Editar pergunta' : 'Nova pergunta';
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }));

  useEffect(() => firstField.current?.focus(), []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateDraft(draft, others);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    const message = await onSubmit(inputOf(draft));
    setBusy(false);
    if (message) setFailure(message);
  }

  const describedBy = (field: keyof DraftErrors, help?: string) =>
    [help, errors[field] && `${id}-${field}-erro`].filter(Boolean).join(' ') || undefined;

  return (
    <form
      noValidate
      onSubmit={(event) => void submit(event)}
      aria-label={title}
      className="flex flex-col gap-4 rounded-lg border border-border bg-muted/40 p-4"
    >
      <p className="font-medium">{title}</p>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-tipo`} className="text-sm font-medium">
          Tipo
        </label>
        <NativeSelect
          ref={firstField}
          id={`${id}-tipo`}
          value={draft.tipo}
          onChange={(event) => set({ tipo: event.target.value as TipoPergunta })}
        >
          {TIPOS_PERGUNTA.map((tipo) => (
            <NativeSelectOption key={tipo} value={tipo}>
              {TIPO_LABEL[tipo]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-texto`} className="text-sm font-medium">
          Pergunta
        </label>
        <Input
          id={`${id}-texto`}
          value={draft.texto}
          maxLength={200}
          autoComplete="off"
          aria-invalid={errors.texto ? true : undefined}
          aria-describedby={describedBy('texto')}
          onChange={(event) => set({ texto: event.target.value })}
        />
        <FieldError id={`${id}-texto-erro`} message={errors.texto} />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-finalidade`} className="text-sm font-medium">
          Para que serve esta pergunta
        </label>
        <Input
          id={`${id}-finalidade`}
          value={draft.finalidade}
          maxLength={300}
          autoComplete="off"
          aria-invalid={errors.finalidade ? true : undefined}
          aria-describedby={describedBy('finalidade', `${id}-finalidade-ajuda`)}
          onChange={(event) => set({ finalidade: event.target.value })}
        />
        <p id={`${id}-finalidade-ajuda`} className="text-sm text-muted-foreground">
          Aparece para quem responde.
        </p>
        <FieldError id={`${id}-finalidade-erro`} message={errors.finalidade} />
      </div>
      {hasOptions(draft.tipo) && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Opções</legend>
          {draft.opcoes.map((option, index) => (
            <div key={index} className="flex gap-2">
              <Input
                value={option}
                maxLength={100}
                autoComplete="off"
                aria-label={`Opção ${index + 1}`}
                aria-invalid={errors.opcoes ? true : undefined}
                aria-describedby={errors.opcoes ? `${id}-opcoes-erro` : undefined}
                onChange={(event) =>
                  set({
                    opcoes: draft.opcoes.map((item, i) =>
                      i === index ? event.target.value : item,
                    ),
                  })
                }
              />
              <Button
                type="button"
                variant="outline"
                aria-label={`Remover a opção ${index + 1}`}
                disabled={draft.opcoes.length <= MIN_OPTIONS}
                onClick={() => set({ opcoes: draft.opcoes.filter((_, i) => i !== index) })}
              >
                Remover
              </Button>
            </div>
          ))}
          <FieldError id={`${id}-opcoes-erro`} message={errors.opcoes} />
          <Button
            type="button"
            variant="outline"
            className="self-start"
            disabled={draft.opcoes.length >= MAX_OPTIONS}
            onClick={() => set({ opcoes: [...draft.opcoes, ''] })}
          >
            Adicionar opção
          </Button>
        </fieldset>
      )}
      <Switch
        label="Obrigatória"
        description="Quem se inscreve precisa responder."
        checked={draft.obrigatoria}
        onCheckedChange={(obrigatoria) => set({ obrigatoria })}
      />
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? 'Salvando…' : initial.id ? 'Salvar pergunta' : 'Incluir pergunta'}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function QuestionCard({
  question,
  index,
  total,
  editable,
  busy,
  onEdit,
  onMove,
  onToggle,
  onRemove,
  editRef,
}: {
  question: Pergunta;
  index: number;
  total: number;
  editable: boolean;
  busy: boolean;
  editRef: (button: HTMLButtonElement | null) => void;
  onEdit: () => void;
  onMove: (direction: -1 | 1) => void;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const number = index + 1;
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
      <span
        aria-hidden="true"
        className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium tabular-nums"
      >
        {number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className={question.ativa ? 'font-medium' : 'font-medium text-muted-foreground'}>
          <span className="sr-only">Pergunta {number}: </span>
          {question.texto}
        </p>
        {question.opcoes.length > 0 && (
          <p className="text-sm text-muted-foreground">{question.opcoes.join(' · ')}</p>
        )}
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline">{TIPO_LABEL[question.tipo]}</Badge>
          <Badge variant={question.obrigatoria ? 'secondary' : 'outline'}>
            {question.obrigatoria ? 'Obrigatória' : 'Opcional'}
          </Badge>
          {!question.ativa && <Badge variant="warning">Desativada</Badge>}
          {question.congelada ? (
            <Badge variant="outline">Já tem respostas</Badge>
          ) : (
            <Badge variant="outline">Sem respostas ainda</Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">Para quê: {question.finalidade}</p>
      </div>
      {editable && (
        <div className="flex flex-wrap gap-2 sm:max-w-64 sm:justify-end">
          <Button
            variant="outline"
            size="icon"
            aria-label={`Subir a pergunta ${number}`}
            disabled={busy || index === 0}
            focusableWhenDisabled
            className="aria-disabled:opacity-50"
            onClick={() => onMove(-1)}
          >
            <ArrowUpIcon />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label={`Descer a pergunta ${number}`}
            disabled={busy || index === total - 1}
            focusableWhenDisabled
            className="aria-disabled:opacity-50"
            onClick={() => onMove(1)}
          >
            <ArrowDownIcon />
          </Button>
          {!question.congelada && (
            <Button
              ref={editRef}
              variant="outline"
              aria-label={`Editar a pergunta ${number}`}
              disabled={busy}
              focusableWhenDisabled
              className="aria-disabled:opacity-50"
              onClick={onEdit}
            >
              Editar
            </Button>
          )}
          <Button
            variant="outline"
            aria-label={`${question.ativa ? 'Desativar' : 'Reativar'} a pergunta ${number}`}
            disabled={busy}
            focusableWhenDisabled
            className="aria-disabled:opacity-50"
            onClick={onToggle}
          >
            {question.ativa ? 'Desativar' : 'Reativar'}
          </Button>
          {!question.congelada && (
            <Button
              variant="outline"
              aria-label={`Remover a pergunta ${number}`}
              disabled={busy}
              focusableWhenDisabled
              className="aria-disabled:opacity-50"
              onClick={onRemove}
            >
              Remover
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Perguntas próprias da atividade, uma por cartão: tipo, texto, finalidade, obrigatória e opções.
 * A pergunta que já recebeu resposta só é desativada ou reativada.
 */
export function QuestionBuilder({
  questions,
  editable,
  onCreate,
  onUpdate,
  onToggle,
  onRemove,
  onMove,
}: {
  questions: readonly Pergunta[];
  editable: boolean;
  onCreate: (input: CreateQuestionInput) => Outcome;
  onUpdate: (question: Pergunta, input: CreateQuestionInput) => Outcome;
  onToggle: (question: Pergunta) => Outcome;
  onRemove: (question: Pergunta) => Outcome;
  onMove: (question: Pergunta, direction: -1 | 1) => Outcome;
}) {
  const [editing, setEditing] = useState<'nova' | string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const active = questions.filter((question) => question.ativa).length;
  const full = active >= QUESTION_LIMIT;
  const counter = useRef<HTMLParagraphElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const editButtons = useRef(new Map<string, HTMLButtonElement>());
  const returnFocus = useRef<(() => HTMLElement | null | undefined) | null>(null);
  const leaving = useRef<string | null>(null);

  // O controle que a pessoa usou some ao gravar ou fechar o formulário: o foco vai para o seguinte.
  useEffect(() => {
    const target = returnFocus.current;
    if (!target || busy) return;
    if (questions.some((question) => question.id === leaving.current)) return;
    returnFocus.current = null;
    leaving.current = null;
    const focused = document.activeElement;
    if (focused && focused !== document.body) return;
    (target() ?? counter.current)?.focus();
  });

  async function run(action: () => Outcome, removed?: string) {
    const origin = document.activeElement;
    setBusy(true);
    setFailure(null);
    const message = await action();
    returnFocus.current = () =>
      origin instanceof HTMLElement && origin.isConnected ? origin : null;
    leaving.current = message ? null : (removed ?? null);
    setBusy(false);
    if (message) setFailure(message);
  }

  function closeForm() {
    const id = editing;
    returnFocus.current = () =>
      id === 'nova' ? addButton.current : id ? editButtons.current.get(id) : null;
    setEditing(null);
  }

  async function save(action: () => Outcome): Outcome {
    const message = await action();
    if (!message) closeForm();
    return message;
  }

  return (
    <div className="flex flex-col gap-3">
      <p
        ref={counter}
        tabIndex={-1}
        className="text-sm text-muted-foreground tabular-nums outline-none"
      >
        {active} de {QUESTION_LIMIT} perguntas ativas
      </p>
      {questions.some((question) => question.congelada) && (
        <p className="rounded-lg border border-warning bg-warning/20 p-3 text-sm text-warning-strong">
          Pergunta que já recebeu resposta não muda: só pode ser desativada. Ela sai da página
          pública e continua nas respostas antigas.
        </p>
      )}
      {questions.length === 0 ? (
        <div className="rounded-lg border border-dashed p-4 text-sm">
          <p className="font-medium">Nenhuma pergunta própria ainda</p>
          <p className="text-muted-foreground">A inscrição pede só os dados de sempre.</p>
        </div>
      ) : (
        <ol aria-label="Perguntas desta atividade" className="divide-y rounded-lg border">
          {questions.map((question, index) => (
            <li key={question.id}>
              {editing === question.id ? (
                <div className="p-3">
                  <QuestionForm
                    initial={draftOf(question)}
                    others={questions}
                    onSubmit={(input) => save(() => onUpdate(question, input))}
                    onCancel={closeForm}
                  />
                </div>
              ) : (
                <QuestionCard
                  question={question}
                  index={index}
                  total={questions.length}
                  editable={editable}
                  busy={busy}
                  editRef={(button) => {
                    if (button) editButtons.current.set(question.id, button);
                    else editButtons.current.delete(question.id);
                  }}
                  onEdit={() => setEditing(question.id)}
                  onMove={(direction) => void run(() => onMove(question, direction))}
                  onToggle={() => void run(() => onToggle(question))}
                  onRemove={() => void run(() => onRemove(question), question.id)}
                />
              )}
            </li>
          ))}
        </ol>
      )}
      {failure && (
        <p role="alert" className="text-sm text-destructive">
          {failure}
        </p>
      )}
      {editable &&
        (editing === 'nova' ? (
          <QuestionForm
            initial={EMPTY_DRAFT}
            others={questions}
            onSubmit={(input) => save(() => onCreate(input))}
            onCancel={closeForm}
          />
        ) : full ? (
          <p className="text-sm text-muted-foreground">
            Limite de {QUESTION_LIMIT} perguntas ativas. Desative uma pergunta para incluir outra.
          </p>
        ) : (
          <Button
            ref={addButton}
            variant="outline"
            className="self-start"
            onClick={() => setEditing('nova')}
          >
            <PlusIcon data-icon="inline-start" />
            Adicionar pergunta
          </Button>
        ))}
    </div>
  );
}
