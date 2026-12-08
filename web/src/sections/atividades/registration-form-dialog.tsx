'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from 'cn';
import { ShieldCheckIcon } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { DateField, PhoneField, TimeField } from '@/components/form/fields';
import { FormField } from '@/components/form-field';
import { ListError } from '@/components/list/list-states';
import { Switch } from '@/components/switch';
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
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api';
import { formatDate, isValidPhone, todayInBrasilia } from '@/lib/br';
import { HH_MM, ISO_DATE } from '@/lib/schemas';
import {
  useFreshRegistration,
  useOpenRegistration,
  useRegistration,
  useUpdateRegistration,
} from '@/queries/inscricoes';
import type { Activity } from '@/types/atividades';
import {
  CAMPOS_ADICIONAIS,
  type CampoDuplicidade,
  type CampoInscricao,
  type Registration,
} from '@/types/inscricoes';
import { registrationLoadFailure } from './format';

const MAX_VAGAS = 10_000;
const MAX_TERMO = 4000;
const MAX_APRESENTACAO = 2000;

const LABELS_ADICIONAIS: Record<CampoInscricao, string> = {
  CPF: 'CPF (Cadastro de Pessoas Físicas)',
  EMAIL: 'E-mail',
  BAIRRO_REGIAO: 'Bairro / Região Administrativa',
  ESCOLARIDADE: 'Escolaridade',
};

// O prazo já gravado continua valendo na edição, mesmo vencido: só um prazo novo precisa ser futuro.
const registrationSchemaFor = (prazoSalvo: string | null) =>
  z
    .object({
      aberta: z.boolean(),
      vagas: z.coerce
        .number({ message: 'Informe o número de vagas.' })
        .int('O número de vagas deve ser um número inteiro.')
        .min(1, 'Informe ao menos 1 vaga.')
        .max(MAX_VAGAS, `O limite máximo é de ${MAX_VAGAS.toLocaleString('pt-BR')} vagas.`),
      camposAdicionais: z.array(z.enum(CAMPOS_ADICIONAIS)),
      campoDuplicidade: z.enum(['CPF', 'EMAIL']),
      confirmacaoPelaEquipe: z.boolean(),
      listaEspera: z.boolean(),
      promocaoAutomatica: z.boolean(),
      termoCompromisso: z
        .string()
        .trim()
        .max(MAX_TERMO, `O texto tem no máximo ${MAX_TERMO.toLocaleString('pt-BR')} caracteres.`),
      apresentacao: z
        .string()
        .trim()
        .max(
          MAX_APRESENTACAO,
          `O texto tem no máximo ${MAX_APRESENTACAO.toLocaleString('pt-BR')} caracteres.`,
        ),
      prazoInscricao: z
        .string()
        .refine((value) => value === '' || ISO_DATE.test(value), 'Informe a data completa.')
        .refine(
          (value) => value === '' || value === prazoSalvo || value >= todayInBrasilia(),
          'O prazo não pode ser uma data que já passou.',
        ),
      prazoHora: z
        .string()
        .refine((value) => value === '' || HH_MM.test(value), 'Informe a hora, como 18:00.'),
      contatoWhatsapp: z
        .string()
        .refine(
          (value) => value === '' || isValidPhone(value),
          'Informe o WhatsApp com DDD, como (61) 99999-8888.',
        ),
    })
    .refine((data) => data.camposAdicionais.includes(data.campoDuplicidade), {
      path: ['campoDuplicidade'],
      message:
        'O dado escolhido para evitar inscrição em dobro precisa estar entre os dados pedidos.',
    })
    .refine((data) => data.prazoHora === '' || data.prazoInscricao !== '', {
      path: ['prazoInscricao'],
      message: 'Informe a data do prazo para usar a hora.',
    });

type RegistrationSchema = ReturnType<typeof registrationSchemaFor>;
type FormValues = z.input<RegistrationSchema>;
export type RegistrationConfigValues = FormValues;
type SchemaOutput = z.output<RegistrationSchema>;

// O formulário do Instituto pede o e-mail e não pede CPF; o repetido sai pelo e-mail.
const DEFAULT_VALUES: FormValues = {
  aberta: true,
  vagas: 30,
  camposAdicionais: ['EMAIL'],
  campoDuplicidade: 'EMAIL',
  confirmacaoPelaEquipe: true,
  listaEspera: true,
  promocaoAutomatica: true,
  termoCompromisso: '',
  apresentacao: '',
  prazoInscricao: '',
  prazoHora: '',
  contatoWhatsapp: '',
};

function valuesFromRegistration(reg: Registration | null): FormValues {
  if (!reg) return DEFAULT_VALUES;
  return {
    aberta: reg.aberta,
    vagas: reg.vagas,
    camposAdicionais: [...reg.camposAdicionais],
    campoDuplicidade: reg.campoDuplicidade,
    confirmacaoPelaEquipe: reg.confirmacaoPelaEquipe ?? false,
    listaEspera: reg.listaEspera,
    promocaoAutomatica: reg.promocaoAutomatica,
    termoCompromisso: reg.termoCompromisso ?? '',
    apresentacao: reg.apresentacao ?? '',
    prazoInscricao: reg.prazoInscricao ?? '',
    prazoHora: reg.prazoHora ?? '',
    contatoWhatsapp: reg.contatoWhatsapp ?? '',
  };
}

function PageFooter({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('border-t pt-4', className)}>{children}</div>;
}

const DEADLINE_FAILURE: Record<string, string> = {
  DEADLINE_INVALID: 'Confira o prazo: informe data e hora entre agora e a data da atividade.',
  DEADLINE_PASSED: 'O prazo de inscrição já terminou. Informe um prazo novo para reabrir.',
};

const FAILURE_BY_CODE: Record<string, string> = {
  REGISTRATION_ALREADY_OPENED: 'A inscrição desta atividade já foi aberta. Atualize a página.',
  INSTRUMENT_INACTIVE: 'O projeto está inativo e não altera inscrições.',
  DUPLICATE_KEY_NOT_ASKED:
    'O campo que identifica cadastro repetido precisa estar entre os campos pedidos.',
};

function failureOf(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível falar com o servidor. Tente de novo.';
  const known = FAILURE_BY_CODE[error.code];
  if (known) return known;
  if (error.status === 403) {
    return 'O seu perfil não tem permissão para configurar a inscrição desta atividade.';
  }
  return 'Não foi possível salvar a configuração da inscrição. Tente de novo.';
}

export function RegistrationFormDialog(props: {
  open: boolean;
  activity: Activity | null;
  instrumentAtivo?: boolean;
  onClose: () => void;
  onSaved: (registration: Registration) => void;
  onOpenShare?: (registration: Registration) => void;
}) {
  return <RegistrationConfig variant="dialog" {...props} />;
}

/**
 * O mesmo formulário na página da inscrição: continua aberto depois de salvar e mostra ao lado a
 * prévia montada com o que está sendo digitado.
 */
export function RegistrationConfigForm({
  activity,
  instrumentAtivo,
  onSaved,
  preview,
  after,
  submitRef,
}: {
  activity: Activity;
  instrumentAtivo?: boolean;
  onSaved: (registration: Registration) => void;
  preview?: (values: RegistrationConfigValues, saved: Registration | null) => ReactNode;
  /** Bloco abaixo do formulário, na mesma coluna, ao lado da prévia. */
  after?: ReactNode;
  submitRef?: Ref<HTMLButtonElement>;
}) {
  return (
    <RegistrationConfig
      variant="page"
      open
      activity={activity}
      instrumentAtivo={instrumentAtivo}
      onClose={() => undefined}
      onSaved={onSaved}
      preview={preview}
      after={after}
      submitRef={submitRef}
    />
  );
}

function RegistrationConfig({
  variant,
  open,
  activity,
  instrumentAtivo = true,
  onClose,
  onSaved,
  onOpenShare,
  preview,
  after,
  submitRef,
}: {
  variant: 'dialog' | 'page';
  open: boolean;
  activity: Activity | null;
  instrumentAtivo?: boolean;
  onClose: () => void;
  onSaved: (registration: Registration) => void;
  onOpenShare?: (registration: Registration) => void;
  preview?: (values: RegistrationConfigValues, saved: Registration | null) => ReactNode;
  after?: ReactNode;
  submitRef?: Ref<HTMLButtonElement>;
}) {
  const activityId = activity?.id ?? '';
  const registrationQuery = useRegistration(activityId, open);
  const openMutation = useOpenRegistration(activityId);
  const updateMutation = useUpdateRegistration(activityId);
  const freshRegistration = useFreshRegistration();

  const [failure, setFailure] = useState<string | null>(null);
  const [currentRegistration, setCurrentRegistration] = useState<Registration | null>(null);
  const lastActivityIdRef = useRef<string | null>(null);
  // A inscrição que os campos mostram; a que chega depois, mais nova, mudou fora do formulário.
  const shownRef = useRef<Registration | null>(null);

  const existing = currentRegistration ?? registrationQuery.data ?? null;
  const isEditing = existing !== null;

  const prazoSalvo = existing?.prazoInscricao ?? null;
  const resolver = useMemo(() => zodResolver(registrationSchemaFor(prazoSalvo)), [prazoSalvo]);
  const form = useForm<FormValues, unknown, SchemaOutput>({
    resolver,
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!open) {
      lastActivityIdRef.current = null;
      return;
    }
    if (lastActivityIdRef.current !== activityId && registrationQuery.isSuccess) {
      lastActivityIdRef.current = activityId;
      setCurrentRegistration(null);
      setFailure(null);
      shownRef.current = registrationQuery.data;
      form.reset(valuesFromRegistration(registrationQuery.data));
    }
  }, [open, activityId, registrationQuery.isSuccess, registrationQuery.data, form]);

  // A inscrição pode mudar por fora com o formulário aberto (cabeçalho da página, outra pessoa).
  // Os campos que mudaram lá acompanham e o que a pessoa editou nos outros fica. Se ela editou um
  // campo que também mudou lá, o formulário segue na versão antiga e salvar cai no conflito.
  useEffect(() => {
    const shown = shownRef.current;
    const latest = registrationQuery.data;
    if (!open || !shown || !latest) return;
    if (latest.atividadeId !== shown.atividadeId || latest.versao <= shown.versao) return;
    // O campo de vagas guarda o texto digitado; a inscrição traz número.
    const text = (value: unknown) =>
      JSON.stringify(typeof value === 'number' ? String(value) : value);
    const same = (a: unknown, b: unknown) => text(a) === text(b);
    const before = valuesFromRegistration(shown);
    const after = valuesFromRegistration(latest);
    const current = form.getValues();
    const names = Object.keys(after) as (keyof FormValues)[];
    const clash = names.some(
      (name) =>
        !same(before[name], after[name]) &&
        !same(current[name], before[name]) &&
        !same(current[name], after[name]),
    );
    if (clash) {
      setCurrentRegistration(shown);
      return;
    }
    const edited = names.filter(
      (name) => same(before[name], after[name]) && !same(current[name], before[name]),
    );
    shownRef.current = latest;
    setCurrentRegistration(latest);
    form.reset(after);
    for (const name of edited) form.setValue(name, current[name], { shouldDirty: true });
  }, [open, registrationQuery.data, form]);

  function close() {
    setFailure(null);
    setCurrentRegistration(null);
    onClose();
  }

  async function reloadAfterConflict(id: string) {
    try {
      const latest = await freshRegistration(id);
      setCurrentRegistration(latest);
      shownRef.current = latest;
      form.reset(valuesFromRegistration(latest));
      setFailure(
        'Outra pessoa alterou esta configuração. Os campos mostram a versão atual: refaça a alteração e salve de novo.',
      );
    } catch {
      setFailure('Conflito de versão detectado. Feche e abra o diálogo novamente.');
    }
  }

  async function onValid(data: SchemaOutput) {
    try {
      let saved: Registration;
      if (existing) {
        saved = await updateMutation.mutateAsync({
          versao: existing.versao,
          aberta: data.aberta,
          vagas: data.vagas,
          camposAdicionais: data.camposAdicionais,
          campoDuplicidade: data.campoDuplicidade,
          confirmacaoPelaEquipe: data.confirmacaoPelaEquipe,
          listaEspera: data.listaEspera,
          promocaoAutomatica: data.listaEspera && data.promocaoAutomatica,
          termoCompromisso: data.termoCompromisso || null,
          apresentacao: data.apresentacao || null,
          prazoInscricao: data.prazoInscricao || null,
          prazoHora: data.prazoHora || null,
          contatoWhatsapp: data.contatoWhatsapp || null,
        });
      } else {
        saved = await openMutation.mutateAsync({
          vagas: data.vagas,
          camposAdicionais: data.camposAdicionais,
          campoDuplicidade: data.campoDuplicidade,
          confirmacaoPelaEquipe: data.confirmacaoPelaEquipe,
          listaEspera: data.listaEspera,
          promocaoAutomatica: data.listaEspera && data.promocaoAutomatica,
          ...(data.termoCompromisso && { termoCompromisso: data.termoCompromisso }),
          ...(data.apresentacao && { apresentacao: data.apresentacao }),
          ...(data.prazoInscricao && { prazoInscricao: data.prazoInscricao }),
          ...(data.prazoHora && { prazoHora: data.prazoHora }),
          ...(data.contatoWhatsapp && { contatoWhatsapp: data.contatoWhatsapp }),
        });
      }
      if (variant === 'dialog') {
        close();
      } else {
        setCurrentRegistration(saved);
        shownRef.current = saved;
        form.reset(valuesFromRegistration(saved));
      }
      onSaved(saved);
    } catch (error) {
      if (existing && error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
        await reloadAfterConflict(activityId);
        return;
      }
      if (
        error instanceof ApiError &&
        (error.code === 'DEADLINE_INVALID' || error.code === 'DEADLINE_PASSED')
      ) {
        form.setError(
          'prazoInscricao',
          { type: 'server', message: DEADLINE_FAILURE[error.code] },
          { shouldFocus: true },
        );
        return;
      }
      if (error instanceof ApiError && error.code === 'DUPLICATE_KEY_NOT_ASKED') {
        form.setError(
          'campoDuplicidade',
          { type: 'server', message: FAILURE_BY_CODE.DUPLICATE_KEY_NOT_ASKED },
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

  const isSubmitting = form.formState.isSubmitting;
  const canSave = instrumentAtivo && !isSubmitting;

  const camposAdicionaisValue =
    useWatch({
      control: form.control,
      name: 'camposAdicionais',
      defaultValue: DEFAULT_VALUES.camposAdicionais,
    }) ?? [];
  const campoDuplicidadeValue = useWatch({
    control: form.control,
    name: 'campoDuplicidade',
    defaultValue: DEFAULT_VALUES.campoDuplicidade,
  });
  const abertaValue = useWatch({
    control: form.control,
    name: 'aberta',
    defaultValue: DEFAULT_VALUES.aberta,
  });
  const equipeConfirmaValue = useWatch({
    control: form.control,
    name: 'confirmacaoPelaEquipe',
    defaultValue: DEFAULT_VALUES.confirmacaoPelaEquipe,
  });
  const listaEsperaValue = useWatch({
    control: form.control,
    name: 'listaEspera',
    defaultValue: DEFAULT_VALUES.listaEspera,
  });
  const promocaoValue = useWatch({
    control: form.control,
    name: 'promocaoAutomatica',
    defaultValue: DEFAULT_VALUES.promocaoAutomatica,
  });
  const allValues = useWatch({ control: form.control }) as FormValues;

  function handleChaveDuplicidadeChange(chave: CampoDuplicidade) {
    form.setValue('campoDuplicidade', chave, { shouldValidate: true });
    if (!camposAdicionaisValue.includes(chave)) {
      form.setValue('camposAdicionais', [...camposAdicionaisValue, chave], {
        shouldValidate: true,
      });
    }
  }

  function handleCampoAdicionalToggle(campo: CampoInscricao, checked: boolean) {
    let nextList: CampoInscricao[];
    if (checked) {
      nextList = [...camposAdicionaisValue, campo];
    } else {
      nextList = camposAdicionaisValue.filter((c) => c !== campo);
    }
    form.setValue('camposAdicionais', nextList, { shouldValidate: true });

    // Se desmarcou o campo que é a chave de duplicidade atual, dispara validação
    if (!checked && campo === campoDuplicidadeValue) {
      form.trigger('campoDuplicidade');
    }
  }

  const Footer = variant === 'dialog' ? DialogFooter : PageFooter;
  const body = registrationQuery.isPending ? (
    <div className="py-8 text-center text-sm text-muted-foreground">
      Carregando configuração da inscrição…
    </div>
  ) : registrationQuery.isError ? (
    <div className="flex flex-col gap-3 py-2">
      <ListError message={registrationLoadFailure(registrationQuery.error)} />
      <Button
        variant="outline"
        onClick={() => void registrationQuery.refetch()}
        className="h-12 min-h-12 self-start"
      >
        Tentar de novo
      </Button>
    </div>
  ) : (
    <form noValidate onSubmit={onSubmit}>
      <FieldGroup>
        {!instrumentAtivo && (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            O projeto está inativo e não abre nem altera inscrições.
          </div>
        )}

        {/* Só na edição: a abertura já cria a inscrição aberta */}
        {isEditing && (
          <Switch
            label="Situação da inscrição"
            description={
              abertaValue
                ? 'Formulário público aceitando novas inscrições'
                : 'Inscrições encerradas (formulário não aceita novos envios)'
            }
            checked={abertaValue}
            disabled={!instrumentAtivo}
            onWord="Aberta"
            offWord="Encerrada"
            onCheckedChange={(next) => form.setValue('aberta', next, { shouldDirty: true })}
          />
        )}

        {/* Vagas */}
        <FormField
          name="vagas"
          label="Número de vagas *"
          description="Limite máximo de participantes confirmados nesta atividade (1 a 10.000)."
          control={form.control}
        >
          {(props) => (
            <Input
              type="number"
              min={1}
              max={MAX_VAGAS}
              disabled={!instrumentAtivo}
              {...props}
              value={props.value === undefined ? '' : String(props.value)}
              onChange={(e) => props.onChange(e.target.value)}
            />
          )}
        </FormField>

        <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border border-border p-4">
          <input
            type="checkbox"
            checked={equipeConfirmaValue}
            disabled={!instrumentAtivo}
            onChange={(e) => form.setValue('confirmacaoPelaEquipe', e.target.checked)}
            className="mt-1 size-4 accent-primary"
          />
          <span className="flex flex-col">
            <span>A vaga é confirmada pela equipe</span>
            <span className="text-sm text-muted-foreground">
              {equipeConfirmaValue
                ? 'Toda inscrição entra como aguardando confirmação; a Gestão ou o Núcleo confirma a vaga depois do contato.'
                : 'A vaga é confirmada na hora, pela ordem de chegada, até acabarem as vagas.'}
            </span>
          </span>
        </label>

        <fieldset
          hidden={equipeConfirmaValue}
          className="flex flex-col gap-3 rounded-lg border border-border p-4"
        >
          <legend className="px-1 text-sm font-medium">Quando as vagas acabarem</legend>
          <label className="flex min-h-12 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={listaEsperaValue}
              disabled={!instrumentAtivo}
              onChange={(e) => form.setValue('listaEspera', e.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
            <span className="flex flex-col">
              <span>Abrir lista de espera</span>
              <span className="text-sm text-muted-foreground">
                {listaEsperaValue
                  ? 'Quem se inscrever depois entra na espera, pela ordem de chegada.'
                  : 'O formulário avisa que as vagas acabaram e não aceita novas inscrições.'}
              </span>
            </span>
          </label>
          <label className="flex min-h-12 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={listaEsperaValue && promocaoValue}
              disabled={!instrumentAtivo || !listaEsperaValue}
              onChange={(e) => form.setValue('promocaoAutomatica', e.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
            <span className="flex flex-col">
              <span>Confirmar a espera sozinha quando houver vaga</span>
              <span className="text-sm text-muted-foreground">
                {listaEsperaValue && promocaoValue
                  ? 'Ao aumentar as vagas, as primeiras da espera passam a confirmadas.'
                  : 'A Gestão ou o Núcleo escolhe quem confirmar, na lista de inscritos.'}
              </span>
            </span>
          </label>
        </fieldset>

        {/* Campos mínimos informativos */}
        <div className="flex flex-col gap-2 rounded-lg border border-muted bg-muted/30 p-4">
          <span className="text-sm font-semibold">Sempre pedidos no formulário</span>
          <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              <input type="checkbox" checked disabled className="size-4" />
              <span>Nome completo, nome de preferência (opcional) e telefone</span>
            </li>
            <li className="flex items-center gap-2">
              <input type="checkbox" checked disabled className="size-4" />
              <span>Data de nascimento e, para menor de 18 anos, o responsável legal</span>
            </li>
            <li className="flex items-center gap-2">
              <input type="checkbox" checked disabled className="size-4" />
              <span>
                Aviso sobre o uso dos dados e as autorizações de comunicados e de imagem e voz
              </span>
            </li>
          </ul>
        </div>

        {/* Campos adicionais */}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Dados a mais que esta atividade pede</span>
          <p className="text-xs text-muted-foreground">Peça só o que a atividade precisa.</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {CAMPOS_ADICIONAIS.map((campo) => {
              const isChecked = camposAdicionaisValue.includes(campo);
              return (
                <label
                  key={campo}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-input p-3 text-sm hover:bg-muted/50"
                >
                  <input
                    type="checkbox"
                    value={campo}
                    checked={isChecked}
                    disabled={!instrumentAtivo}
                    onChange={(e) => handleCampoAdicionalToggle(campo, e.target.checked)}
                    className="size-5 rounded border-input text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <span>{LABELS_ADICIONAIS[campo]}</span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Campo que identifica cadastro repetido */}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">Como evitar inscrição em dobro *</span>
          <p className="text-xs text-muted-foreground">
            O sistema não aceita duas inscrições com o mesmo dado nesta atividade. O dado escolhido
            passa a ser pedido no formulário.
          </p>
          <div
            className="flex flex-wrap gap-4"
            role="radiogroup"
            aria-label="Como evitar inscrição em dobro"
          >
            {(['CPF', 'EMAIL'] as const).map((chave) => (
              <label
                key={chave}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-input p-3 text-sm hover:bg-muted/50"
              >
                <input
                  type="radio"
                  name="campoDuplicidade"
                  value={chave}
                  checked={campoDuplicidadeValue === chave}
                  disabled={!instrumentAtivo}
                  onChange={() => handleChaveDuplicidadeChange(chave)}
                  className="size-5 text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span>{chave === 'CPF' ? 'Pelo CPF' : 'Pelo e-mail'}</span>
              </label>
            ))}
          </div>
          {form.formState.errors.campoDuplicidade && (
            <p role="alert" className="text-xs text-destructive">
              {form.formState.errors.campoDuplicidade.message}
            </p>
          )}
        </div>

        <FormField
          name="termoCompromisso"
          label="Compromissos da turma (opcional)"
          description="Com texto, o formulário mostra os compromissos e só aceita a inscrição de quem marcar que concorda. A inscrição guarda o texto aceito."
          control={form.control}
        >
          {(props) => (
            <Textarea {...props} rows={4} disabled={!instrumentAtivo} value={props.value ?? ''} />
          )}
        </FormField>

        <fieldset className="flex flex-col gap-5 rounded-lg border border-border p-4">
          <legend className="px-1 text-sm font-semibold">
            Apresentação na página de inscrição
          </legend>
          <p className="-mt-3 text-xs text-muted-foreground">
            {activity
              ? `A página já mostra o título, a data (${formatDate(activity.data)}) e o local. Tudo aqui é opcional.`
              : 'A página já mostra o título, a data e o local. Tudo aqui é opcional.'}
          </p>
          <FormField
            name="apresentacao"
            label="Texto de apresentação"
            description="O que é a atividade, para quem é, o que se aprende e o que levar."
            control={form.control}
          >
            {(props) => (
              <Textarea {...props} rows={5} disabled={!instrumentAtivo} value={props.value ?? ''} />
            )}
          </FormField>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <DateField
              control={form.control}
              name="prazoInscricao"
              label="Inscrições até"
              description="Depois disso, o link mostra que as inscrições terminaram."
              min={todayInBrasilia()}
              max={activity?.data}
              disabled={!instrumentAtivo}
            />
            <TimeField
              control={form.control}
              name="prazoHora"
              label="Hora do prazo"
              description="Sem hora, as inscrições vão até as 23h59."
              disabled={!instrumentAtivo}
            />
          </div>
          <PhoneField
            control={form.control}
            name="contatoWhatsapp"
            label="WhatsApp do Instituto para dúvidas"
            description="Use um número do Instituto, não um número pessoal."
            disabled={!instrumentAtivo}
          />
        </fieldset>

        {/* Aviso de tratamento de dados */}
        <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-primary/5 p-4 text-xs text-muted-foreground">
          <ShieldCheckIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <strong className="block font-medium text-foreground">Proteção de dados</strong>O
            formulário não pede raça, religião, saúde, filiação partidária nem outros dados
            sensíveis. Só os dados da lista acima podem ser pedidos.
          </div>
        </div>

        {failure && (
          <p role="alert" className="text-sm text-destructive">
            {failure}
          </p>
        )}
      </FieldGroup>

      <Footer className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {existing && onOpenShare && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              close();
              onOpenShare(existing);
            }}
            className="h-12 min-h-12"
          >
            Link e QR Code
          </Button>
        )}
        {variant === 'dialog' ? (
          <Button
            type="button"
            variant="ghost"
            onClick={close}
            disabled={isSubmitting}
            className="h-12 min-h-12"
          >
            Cancelar
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            onClick={() => form.reset(valuesFromRegistration(existing))}
            disabled={isSubmitting || !form.formState.isDirty}
            className="h-12 min-h-12"
          >
            Descartar alterações
          </Button>
        )}
        <Button ref={submitRef} type="submit" disabled={!canSave} className="h-12 min-h-12">
          {isSubmitting ? 'Salvando…' : isEditing ? 'Salvar alterações' : 'Abrir inscrição'}
        </Button>
      </Footer>
    </form>
  );

  if (variant === 'page') {
    return preview ? (
      <div className="grid items-start gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          {body}
          {after}
        </div>
        <aside
          aria-label="Prévia da página pública"
          className="hidden flex-col gap-2 min-[900px]:sticky min-[900px]:top-4 min-[900px]:flex"
        >
          <p className="text-sm font-medium">
            Prévia da página pública{' '}
            <span className="font-normal text-muted-foreground">· atualiza a cada mudança</span>
          </p>
          {preview(allValues, existing)}
        </aside>
      </div>
    ) : (
      <div className="flex flex-col gap-6">
        {body}
        {after}
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isSubmitting && close()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? 'Editar formulário de inscrição' : 'Configurar formulário de inscrição'}
          </DialogTitle>
          <DialogDescription>
            {activity
              ? `Defina as vagas e os dados pedidos no formulário de "${activity.titulo}".`
              : 'Defina as vagas e os dados pedidos no formulário.'}
          </DialogDescription>
        </DialogHeader>

        {body}
      </DialogContent>
    </Dialog>
  );
}
