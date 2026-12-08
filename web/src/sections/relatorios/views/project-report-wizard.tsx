'use client';

import { FileCheckIcon, FileTextIcon, TriangleAlertIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSession } from '@/auth/hooks/use-session';
import { ListEmpty, ListError } from '@/components/list/list-states';
import { Stepper, type StepperStep } from '@/components/stepper';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import { formatDate, formatDateTime, formatNumber, todayInBrasilia } from '@/lib/br';
import { useFinalizeReport, useReportPreview, useReports } from '@/queries/relatorios';
import { plannedNumber, REACHES } from '@/sections/metas/format';
import {
  REPORT_JUSTIFICATION_MAX_LENGTH,
  buildJustificationPayload,
  computePendingReportItems,
  finalizeFailureMessage,
  mergeUnresolvedPendencias,
  pendenciaReasonText,
  readReportPendencias,
  reportGoalLabel,
  requiresJustification,
} from '@/sections/metas/report-finalization';
import type { GoalReach } from '@/types/metas';
import type { Report, ReportPendencia, ReportPreview, ReportPreviewGoal } from '@/types/relatorios';
import { ReportPdfDialog } from '../report-pdf-dialog';
import { periodChoices, validPeriod } from '../report-periods';

const STEPS = ['Período', 'Conferir', 'Justificar', 'Emitir'] as const;
const PERIOD = 0;
const REVIEW = 1;
const JUSTIFY = 2;
const ISSUE = 3;

function ReachBadge({ reach }: { reach: GoalReach | null }) {
  if (reach === 'CUMPRIDA') return <Badge variant="success">{REACHES.CUMPRIDA}</Badge>;
  if (reach === 'PARCIALMENTE_CUMPRIDA') {
    return <Badge variant="warning">{REACHES.PARCIALMENTE_CUMPRIDA}</Badge>;
  }
  if (reach === 'NAO_CUMPRIDA') return <Badge variant="destructive">{REACHES.NAO_CUMPRIDA}</Badge>;
  return <Badge variant="secondary">Sem resultado no período</Badge>;
}

function withUnit(value: number, unit: string | null): string {
  return unit ? `${formatNumber(value)} ${unit}` : formatNumber(value);
}

// Na qualitativa o parâmetro planejado é opcional; sem ele, a linha mostra só o resultado.
function plannedText(goal: ReportPreviewGoal): string | null {
  if (goal.modalidadeAfericao !== 'QUANTITATIVA') return goal.parametroPlanejado;
  const planned = goal.resultado?.parametroPlanejado ?? plannedNumber(goal.parametroPlanejado);
  return planned === null ? 'A definir' : withUnit(planned, goal.unidade);
}

function reachedText(goal: ReportPreviewGoal, to: string): string {
  if (!goal.resultado) return `nenhum até ${formatDate(to)}`;
  const when = `em ${formatDate(goal.resultado.dataReferencia)}`;
  if (goal.modalidadeAfericao === 'QUANTITATIVA' && goal.resultado.valorAlcancado !== null) {
    return `${withUnit(goal.resultado.valorAlcancado, goal.unidade)} ${when}`;
  }
  return `${goal.resultado.descricao} (${when})`;
}

function previewFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta a prévia do relatório.';
  }
  if (error instanceof ApiError && error.status === 400) {
    return 'O período não vale para a prévia. Volte ao passo Período e confira as datas.';
  }
  if (error instanceof ApiError && error.status === 404) {
    return 'O projeto não foi encontrado. Volte à lista de projetos.';
  }
  return 'Não foi possível carregar a prévia do relatório. Tente de novo.';
}

function count(total: number, one: string, many: string): string {
  return `${total} ${total === 1 ? one : many}`;
}

function GoalTitle({ goal }: { goal: ReportPreviewGoal }) {
  return (
    <span className="font-medium">
      {reportGoalLabel(goal)} · {goal.objetivo}
    </span>
  );
}

function Total({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-lg border bg-card p-4">
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      <span className="text-sm text-muted-foreground">{label}</span>
    </div>
  );
}

/**
 * Relatório de Execução do Objeto em quatro passos: período, conferência por meta, justificativas
 * e emissão. Usa a prévia e a finalização da aba Relatórios.
 */
export function ProjectReportWizard({
  projectId,
  projectStart,
  projectEnd,
  instrumentActive = true,
}: {
  projectId: string;
  projectStart: string;
  projectEnd: string;
  instrumentActive?: boolean;
}) {
  const { session } = useSession();
  const today = todayInBrasilia();
  const choices = periodChoices(projectStart, projectEnd, today);
  const [step, setStep] = useState(PERIOD);
  const [choice, setChoice] = useState<string | null>(choices[0]?.key ?? null);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [justifications, setJustifications] = useState<Record<string, string>>({});
  const [apiPendencias, setApiPendencias] = useState<ReportPendencia[] | null>(null);
  const [blockedPreview, setBlockedPreview] = useState<ReportPreview>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [emitted, setEmitted] = useState<Report | null>(null);
  const [pdfOpen, setPdfOpen] = useState(false);
  const reports = useReports(projectId, emitted !== null);
  // Retificar, na lista de relatórios emitidos, gera a versão seguinte do mesmo período.
  const current =
    reports.data
      ?.filter(
        (report) =>
          report.periodoInicio === emitted?.periodoInicio &&
          report.periodoFim === emitted?.periodoFim,
      )
      .reduce<Report | null>(
        (latest, report) => (latest && latest.versao >= report.versao ? latest : report),
        null,
      ) ?? emitted;
  const textareas = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const panel = useRef<HTMLDivElement>(null);
  const refusal = useRef<HTMLDivElement>(null);
  const missing = useRef<HTMLElement>(null);

  // O botão fica desabilitado enquanto emite e, com isso, perde o foco; a recusa o recebe.
  useEffect(() => {
    if (submitError) refusal.current?.focus();
    else if (apiPendencias) missing.current?.focus();
  }, [submitError, apiPendencias]);

  const chosen = choices.find((item) => item.key === choice);
  const from = chosen?.from ?? customFrom;
  const to = chosen?.to ?? customTo;
  const periodOk = validPeriod(from, to);
  const periodLabel = chosen
    ? chosen.label
    : periodOk
      ? `${formatDate(from)} a ${formatDate(to)}`
      : 'Escolha as datas';

  const confirmed = periodOk && step > PERIOD;
  const preview = useReportPreview(projectId, confirmed ? from : '', confirmed ? to : '');
  const finalize = useFinalizeReport(projectId);
  const manager = session?.perfil === 'PRESIDENCIA_GESTAO';
  const canIssue = manager && instrumentActive;

  const goals = preview.data?.metas ?? [];
  const active = goals.filter((goal) => !goal.rascunho && !goal.etapas);
  const drafts = goals.filter((goal) => goal.rascunho);
  const toJustify = active.filter((goal) => requiresJustification(goal.status));
  // Até a prévia voltar atualizada, vale a lista do bloqueio: a prévia de antes não sabe o que mudou.
  const pending = preview.data
    ? apiPendencias
      ? preview.data === blockedPreview
        ? apiPendencias
        : mergeUnresolvedPendencias(apiPendencias, goals, justifications)
      : computePendingReportItems(goals, justifications)
    : [];

  function resetAttempt() {
    setApiPendencias(null);
    setSubmitError(null);
    setEmitted(null);
  }

  function choosePeriod(key: string | null) {
    setChoice(key);
    resetAttempt();
  }

  // O botão que levou ao passo some com o passo anterior; o foco vai para o passo novo.
  function goTo(next: number) {
    setStep(next);
    const first =
      next === JUSTIFY
        ? toJustify.find((goal) => !(justifications[goal.id] ?? '').trim())
        : undefined;
    requestAnimationFrame(() => ((first && textareas.current[first.id]) || panel.current)?.focus());
  }

  async function issue() {
    if (!preview.data) return;
    setSubmitError(null);
    try {
      const justificativas = buildJustificationPayload(goals, justifications);
      const report = await finalize.mutateAsync({
        from,
        to,
        ...(justificativas ? { justificativas } : {}),
      });
      setEmitted(report);
      setApiPendencias(null);
      toast.add({
        type: 'success',
        title: `Relatório emitido (versão ${report.versao})`,
        description: `Período de ${formatDate(report.periodoInicio)} a ${formatDate(report.periodoFim)}.`,
      });
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 422 &&
        error.code === 'REPORT_FINALIZATION_BLOCKED'
      ) {
        const parsed = readReportPendencias(error.details);
        setApiPendencias(parsed.length > 0 ? parsed : pending);
        setBlockedPreview(preview.data);
        void preview.refetch();
        toast.add({
          type: 'warning',
          title: 'Emissão do relatório bloqueada',
          description: 'Resolva o que falta para emitir e tente de novo.',
        });
        return;
      }
      setSubmitError(finalizeFailureMessage(error));
    }
  }

  const steps: StepperStep[] = [
    { label: STEPS[PERIOD], description: periodLabel },
    { label: STEPS[REVIEW], description: 'resultado de cada meta' },
    {
      label: STEPS[JUSTIFY],
      description: preview.data
        ? count(toJustify.length, 'meta', 'metas')
        : 'o que não foi cumprido',
    },
    {
      label: STEPS[ISSUE],
      description: current
        ? `versão ${current.versao} emitida`
        : preview.data
          ? count(pending.length, 'pendência', 'pendências')
          : 'relatório e PDF',
    },
  ];

  const previewState =
    preview.isError && !preview.data ? (
      <div className="flex flex-col gap-3">
        <ListError message={previewFailure(preview.error)} />
        <Button variant="outline" className="self-start" onClick={() => void preview.refetch()}>
          Tentar de novo
        </Button>
      </div>
    ) : !preview.data ? (
      <div
        role="status"
        className="flex flex-col gap-3"
        aria-busy="true"
        aria-label="Carregando a prévia"
      >
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    ) : null;

  return (
    <section aria-labelledby="relatorio-heading" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="relatorio-heading" className="text-lg font-semibold">
          Relatório de Execução do Objeto
        </h2>
        <p className="text-sm text-muted-foreground">
          Os números vêm do resultado registrado em cada meta até o fim do período escolhido.
        </p>
        <p className="text-sm text-muted-foreground">
          O relatório oficial é o apresentado ao financiador; este organiza o material para ele.
        </p>
      </div>

      <Stepper
        label="Passos do relatório"
        steps={steps}
        current={step}
        onSelect={goTo}
        canSelect={(index) => index === PERIOD || periodOk}
      />

      {step === PERIOD && (
        <div
          ref={panel}
          role="group"
          aria-label={STEPS[PERIOD]}
          tabIndex={-1}
          className="flex flex-col gap-4 outline-none"
        >
          <fieldset className="flex flex-col gap-2 rounded-lg border p-4">
            <legend className="px-1 text-sm font-semibold">Qual período?</legend>
            {[...choices, { key: 'outras', label: 'Outras datas', from: '', to: '' }].map(
              (item) => {
                const selected = item.key === 'outras' ? !chosen : item.key === choice;
                return (
                  <label
                    key={item.key}
                    className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-input px-3 py-2 text-sm hover:bg-muted/50"
                  >
                    <input
                      type="radio"
                      name="periodo-relatorio"
                      checked={selected}
                      onChange={() => choosePeriod(item.key === 'outras' ? null : item.key)}
                      className="size-5 accent-primary"
                    />
                    <span className="flex flex-col">
                      <span className="font-medium">{item.label}</span>
                      {item.from && (
                        <span className="text-muted-foreground">
                          {formatDate(item.from)} a {formatDate(item.to)}
                        </span>
                      )}
                    </span>
                  </label>
                );
              },
            )}
            {!chosen && (
              <div className="flex flex-wrap items-end gap-4 pt-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="relatorio-de" className="text-sm font-medium">
                    Data inicial
                  </label>
                  <Input
                    id="relatorio-de"
                    type="date"
                    value={customFrom}
                    onChange={(event) => {
                      setCustomFrom(event.target.value);
                      resetAttempt();
                    }}
                    className="w-44"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="relatorio-ate" className="text-sm font-medium">
                    Data final
                  </label>
                  <Input
                    id="relatorio-ate"
                    type="date"
                    value={customTo}
                    onChange={(event) => {
                      setCustomTo(event.target.value);
                      resetAttempt();
                    }}
                    className="w-44"
                  />
                </div>
                {customFrom && customTo && customFrom > customTo && (
                  <p role="alert" className="text-sm text-destructive">
                    A data inicial não pode ser posterior à data final.
                  </p>
                )}
              </div>
            )}
          </fieldset>
          <Button className="self-start" disabled={!periodOk} onClick={() => goTo(REVIEW)}>
            Conferir o período
          </Button>
        </div>
      )}

      {step === REVIEW && (
        <div
          ref={panel}
          role="group"
          aria-label={STEPS[REVIEW]}
          tabIndex={-1}
          className="flex flex-col gap-4 outline-none"
        >
          {previewState ??
            (goals.length === 0 ? (
              <ListEmpty
                icon={FileTextIcon}
                title="Nenhuma meta no projeto"
                description="As metas cadastradas aparecem aqui com o resultado do período."
              />
            ) : (
              <>
                <ul className="flex flex-col gap-2">
                  {active.map((goal) => (
                    <li key={goal.id} className="flex flex-col gap-2 rounded-lg border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <GoalTitle goal={goal} />
                        <span className="flex items-center gap-2">
                          <ReachBadge reach={goal.status} />
                          {goal.percentual !== null && (
                            <span className="text-sm font-medium tabular-nums">
                              {formatNumber(goal.percentual)}%
                            </span>
                          )}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {plannedText(goal) && `Planejado: ${plannedText(goal)} · `}Resultado:{' '}
                        {reachedText(goal, to)}
                      </p>
                    </li>
                  ))}
                </ul>
                {drafts.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    Fora do relatório, em rascunho:{' '}
                    {drafts.map((goal) => reportGoalLabel(goal).toLowerCase()).join(', ')}.
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  Para registrar um resultado, abra a aba Metas e escolha &ldquo;Registrar
                  resultado&rdquo; nas ações da meta.
                </p>
              </>
            ))}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => goTo(PERIOD)}>
              Voltar
            </Button>
            <Button onClick={() => goTo(JUSTIFY)} disabled={!preview.data}>
              Seguir para as justificativas
            </Button>
          </div>
        </div>
      )}

      {step === JUSTIFY && (
        <div
          ref={panel}
          role="group"
          aria-label={STEPS[JUSTIFY]}
          tabIndex={-1}
          className="flex flex-col gap-4 outline-none"
        >
          {previewState ??
            (toJustify.length === 0 ? (
              <p className="rounded-lg border p-4 text-sm text-muted-foreground">
                Nenhuma meta pede justificativa neste período.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {toJustify.map((goal) => {
                  const text = justifications[goal.id] ?? '';
                  const id = `justificativa-${goal.id}`;
                  return (
                    <li key={goal.id} className="flex flex-col gap-2 rounded-lg border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <GoalTitle goal={goal} />
                        <ReachBadge reach={goal.status} />
                      </div>
                      {canIssue && !emitted ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <label htmlFor={id} className="text-sm font-medium">
                              Justificativa da {reportGoalLabel(goal).toLowerCase()}
                            </label>
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {text.length}/{REPORT_JUSTIFICATION_MAX_LENGTH}
                            </span>
                          </div>
                          <Textarea
                            id={id}
                            ref={(element) => {
                              textareas.current[goal.id] = element;
                            }}
                            value={text}
                            maxLength={REPORT_JUSTIFICATION_MAX_LENGTH}
                            aria-invalid={apiPendencias !== null && !text.trim()}
                            placeholder="Por que a meta não foi cumprida por inteiro e o que será feito (Lei 13.019/2014, art. 64, §1º)."
                            onChange={(event) => {
                              setJustifications((current) => ({
                                ...current,
                                [goal.id]: event.target.value,
                              }));
                              setSubmitError(null);
                            }}
                          />
                        </>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {text.trim() ? text : 'A justificativa é escrita na emissão.'}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            ))}
          {!canIssue && toJustify.length > 0 && (
            <p className="text-sm text-muted-foreground">
              A emissão e as justificativas são da Presidência e Gestão.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => goTo(REVIEW)}>
              Voltar
            </Button>
            <Button onClick={() => goTo(ISSUE)} disabled={!preview.data}>
              Seguir para a emissão
            </Button>
          </div>
        </div>
      )}

      {step === ISSUE && (
        <div
          ref={panel}
          role="group"
          aria-label={STEPS[ISSUE]}
          tabIndex={-1}
          className="flex flex-col gap-4 outline-none"
        >
          {previewState ??
            (current ? (
              <div
                role="status"
                className="flex flex-col gap-3 rounded-lg border border-success/40 bg-success/10 p-4 text-sm"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <FileCheckIcon className="size-4 shrink-0 text-success" aria-hidden="true" />
                  Relatório emitido · versão {current.versao}
                </span>
                <p className="text-muted-foreground">
                  Período de {formatDate(current.periodoInicio)} a {formatDate(current.periodoFim)}{' '}
                  · {count(current.metas.length, 'meta apurada', 'metas apuradas')} · emitido por{' '}
                  {current.emitidoPor.nome} em {formatDateTime(current.criadoEm)}. Esta versão não
                  muda; uma retificação gera a versão seguinte.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => setPdfOpen(true)}>Baixar PDF</Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      resetAttempt();
                      setJustifications({});
                      goTo(PERIOD);
                    }}
                  >
                    Emitir outro período
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Total
                    value={`${active.filter((goal) => goal.resultado).length} de ${active.length}`}
                    label="metas com resultado"
                  />
                  <Total
                    value={String(active.filter((goal) => goal.status === 'CUMPRIDA').length)}
                    label="cumpridas"
                  />
                  <Total value={String(toJustify.length)} label="pedem justificativa" />
                </div>

                <section
                  ref={missing}
                  aria-labelledby="pendencias-heading"
                  tabIndex={-1}
                  className="flex flex-col gap-2 rounded-lg border p-4 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <h3
                    id="pendencias-heading"
                    className="flex items-center gap-2 text-base font-semibold"
                  >
                    {pending.length > 0 && (
                      <TriangleAlertIcon
                        className="size-4 shrink-0 text-warning-strong"
                        aria-hidden="true"
                      />
                    )}
                    O que falta para emitir
                  </h3>
                  {pending.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {!apiPendencias
                        ? 'Nada pendente. O relatório pode ser emitido.'
                        : preview.data === blockedPreview
                          ? 'A emissão foi bloqueada. Recarregue a página para ver o que falta.'
                          : 'Já está tudo resolvido. Emita o relatório de novo.'}
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {pending.map((item) => (
                        <li
                          key={item.metaId}
                          className="flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                          <span>
                            <span className="font-medium">{reportGoalLabel(item)}</span> ·{' '}
                            {pendenciaReasonText(item)}
                          </span>
                          <Button
                            variant="outline"
                            onClick={() =>
                              goTo(item.motivo === 'SEM_JUSTIFICATIVA' ? JUSTIFY : REVIEW)
                            }
                          >
                            {item.motivo === 'SEM_JUSTIFICATIVA' ? 'Justificar' : 'Conferir'}
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {submitError && (
                  <div
                    ref={refusal}
                    tabIndex={-1}
                    className="rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <ListError message={submitError} />
                  </div>
                )}

                {canIssue ? (
                  <Button
                    className="self-start"
                    onClick={() => void issue()}
                    disabled={finalize.isPending || pending.length > 0 || active.length === 0}
                  >
                    {finalize.isPending ? 'Emitindo…' : 'Emitir relatório'}
                  </Button>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {manager
                      ? 'Projeto inativo: não permite emitir relatórios.'
                      : 'A emissão é da Presidência e Gestão. Você pode conferir o período e o que falta.'}
                  </p>
                )}
              </>
            ))}
          {!emitted && (
            <Button variant="outline" className="self-start" onClick={() => goTo(JUSTIFY)}>
              Voltar
            </Button>
          )}
        </div>
      )}

      <ReportPdfDialog
        projectId={projectId}
        open={pdfOpen}
        report={current}
        onClose={() => setPdfOpen(false)}
      />
    </section>
  );
}
