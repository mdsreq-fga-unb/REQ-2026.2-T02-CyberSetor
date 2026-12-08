'use client';

import { CheckList } from '@/components/check-list';
import { DefinitionList } from '@/components/definition-list';
import type { RowAction } from '@/components/list/row-actions-menu';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatActivityWhen, formatDate, todayInBrasilia } from '@/lib/br';
import { useProjectFiles } from '@/queries/arquivos';
import { FilesTable } from '@/sections/arquivos/files-table';
import type { Activity } from '@/types/atividades';
import type { Pasta, ProjectFile } from '@/types/arquivos';
import type { Goal } from '@/types/metas';
import { resultText } from './format';
import { useGoalResults } from './goal-queries';
import { goalSignal, linkedActivities, measurementMeans, missingEvidence } from './goal-signal';
import {
  goalKind,
  goalLabel,
  goalNumber,
  isConcludedSignal,
  leafSignal,
  parentSignal,
} from './goal-tree';

function period(goal: Goal): string | null {
  if (!goal.periodoInicio && !goal.periodoFim) return null;
  const start = goal.periodoInicio ? formatDate(goal.periodoInicio) : '…';
  const end = goal.periodoFim ? formatDate(goal.periodoFim) : '…';
  return `${start} a ${end}`;
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold">
        {title}
        {count !== undefined && (
          <span className="ml-2 font-normal text-muted-foreground tabular-nums">{count}</span>
        )}
      </h3>
      {children}
    </section>
  );
}

function Results({ projectId, goal }: { projectId: string; goal: Goal }) {
  const results = useGoalResults(projectId, goal.id);
  if (results.isPending) return <Skeleton className="h-12 w-full" aria-hidden="true" />;
  if (results.error && !results.data) {
    return (
      <p role="alert" className="text-destructive">
        Não foi possível carregar os resultados. Tente de novo.
      </p>
    );
  }
  if (results.data.length === 0) {
    return <p className="text-muted-foreground">Nenhum resultado registrado.</p>;
  }
  return (
    <ul className="divide-y rounded-lg border">
      {results.data.map((result) => (
        <li key={result.id} className="flex flex-col gap-0.5 px-3 py-2.5">
          <span className="font-medium">
            {formatDate(result.dataReferencia)} · {resultText(result, goal.unidade)}
          </span>
          <span>{result.descricao}</span>
          <span className="text-muted-foreground">Registrado por {result.registradoPor.nome}</span>
        </li>
      ))}
    </ul>
  );
}

function Activities({
  activities,
  kind,
  today,
}: {
  activities: Activity[];
  kind: string;
  today: string;
}) {
  if (activities.length === 0) {
    return <p className="text-muted-foreground">Nenhuma atividade ligada a esta {kind}.</p>;
  }
  return (
    <ul className="divide-y rounded-lg border">
      {activities.map((activity) => (
        <li key={activity.id} className="flex flex-col gap-0.5 px-3 py-2.5">
          <span className="font-medium">{activity.titulo}</span>
          <span className="text-muted-foreground">
            {formatActivityWhen(activity)} · {activity.data < today ? 'realizada' : 'prevista'}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ActionButtons({ goal, actions }: { goal: Goal; actions: RowAction[] }) {
  if (actions.length === 0) return null;
  return (
    <div
      role="group"
      aria-label={`Ações da ${goalLabel(goal).toLowerCase()}`}
      className="flex flex-wrap gap-2"
    >
      {actions.map((action) => (
        <Button key={action.label} variant="outline" onClick={action.onSelect}>
          {action.label}
        </Button>
      ))}
    </div>
  );
}

function GoalLink({ goal, onOpen }: { goal: Goal; onOpen: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(goal.id)}
      className="self-start rounded-sm text-left font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {goalNumber(goal)} · {goal.objetivo}
    </button>
  );
}

function ParentDetail({
  goal,
  steps,
  activities,
  actions,
  onOpenGoal,
}: {
  goal: Goal;
  steps: Goal[];
  activities: Activity[] | undefined;
  actions: RowAction[];
  onOpenGoal: (id: string) => void;
}) {
  const today = todayInBrasilia();
  const signals = steps.map((step) => leafSignal(step, activities, today));
  const signal = parentSignal(signals);
  const done = signals.filter(isConcludedSignal).length;
  const teams = [...new Set(steps.map((step) => step.setor?.nome ?? 'Sem equipe'))];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        {goal.descricao !== goal.objetivo && <p>{goal.descricao}</p>}
        <p className="flex flex-wrap items-center gap-2">
          <Badge variant={signal.variant}>{signal.label}</Badge>
          <span className="text-muted-foreground">{signal.phrase}</span>
        </p>
      </div>

      <ActionButtons goal={goal} actions={actions} />

      <DefinitionList
        items={[
          { label: 'Etapas concluídas', value: `${done} de ${steps.length}` },
          { label: 'Equipes', value: teams.join(', '), wide: true },
          ...(goal.requisitos.length > 0
            ? [
                {
                  label: 'Exigências do instrumento',
                  value: goal.requisitos
                    .map((requirement) => requirement.referencia ?? requirement.descricao)
                    .join(' · '),
                  wide: true,
                },
              ]
            : []),
        ]}
      />

      <Section title="Etapas" count={steps.length}>
        <ul
          aria-label={`Etapas da meta ${goalNumber(goal)}`}
          className="divide-y rounded-lg border"
        >
          {steps.map((step, index) => (
            <li key={step.id} className="flex flex-col gap-1 px-3 py-2.5">
              <GoalLink goal={step} onOpen={onOpenGoal} />
              <span className="flex flex-wrap items-center gap-2 text-sm">
                <Badge variant={signals[index].variant}>{signals[index].label}</Badge>
                <span className="text-muted-foreground">
                  {signals[index].phrase} · {step.setor?.nome ?? 'Sem equipe'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export function GoalDetail({
  projectId,
  goal,
  goals = [],
  activities,
  readsFiles,
  actions,
  canRemoveFile,
  onRemoveFile,
  onOpenGoal = () => {},
}: {
  projectId: string;
  goal: Goal;
  /** Todas as metas e etapas do projeto, para a meta mãe e as etapas. */
  goals?: Goal[];
  activities: Activity[] | undefined;
  readsFiles: boolean;
  actions: RowAction[];
  canRemoveFile: (pasta: Pasta) => boolean;
  onRemoveFile: (file: ProjectFile) => void;
  onOpenGoal?: (id: string) => void;
}) {
  const steps = goals
    .filter((item) => item.metaPaiId === goal.id)
    .sort((a, b) => a.ordem - b.ordem);
  const parent = goal.metaPaiId ? goals.find((item) => item.id === goal.metaPaiId) : undefined;
  if (steps.length > 0) {
    return (
      <ParentDetail
        goal={goal}
        steps={steps}
        activities={activities}
        actions={actions}
        onOpenGoal={onOpenGoal}
      />
    );
  }
  return (
    <LeafDetail
      projectId={projectId}
      goal={goal}
      goals={goals}
      parent={parent}
      activities={activities}
      readsFiles={readsFiles}
      actions={actions}
      canRemoveFile={canRemoveFile}
      onRemoveFile={onRemoveFile}
      onOpenGoal={onOpenGoal}
    />
  );
}

function LeafDetail({
  projectId,
  goal,
  goals,
  parent,
  activities,
  readsFiles,
  actions,
  canRemoveFile,
  onRemoveFile,
  onOpenGoal,
}: {
  projectId: string;
  goal: Goal;
  goals: Goal[];
  parent: Goal | undefined;
  activities: Activity[] | undefined;
  readsFiles: boolean;
  actions: RowAction[];
  canRemoveFile: (pasta: Pasta) => boolean;
  onRemoveFile: (file: ProjectFile) => void;
  onOpenGoal: (id: string) => void;
}) {
  const today = todayInBrasilia();
  const files = useProjectFiles(projectId, goal.id, readsFiles);
  const linked = activities ? linkedActivities(goal, activities) : undefined;
  const missing =
    files.data && activities ? missingEvidence(goal, activities, files.data, today) : null;
  const signal = goalSignal(goal, today, missing !== null);
  const means = measurementMeans(goal.formaComprovacao);
  const measure = [goal.parametroPlanejado, goal.unidade].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        {parent && (
          <p className="flex flex-col gap-0.5 text-sm">
            <span className="text-muted-foreground">Etapa da meta</span>
            <GoalLink goal={parent} onOpen={onOpenGoal} />
          </p>
        )}
        {goal.descricao !== goal.objetivo && <p>{goal.descricao}</p>}
        <p className="flex flex-wrap items-center gap-2">
          <Badge variant={signal.variant}>{signal.label}</Badge>
          <span className="text-muted-foreground">{signal.phrase}</span>
        </p>
      </div>

      <ActionButtons goal={goal} actions={actions} />

      <DefinitionList
        items={[
          { label: 'Indicador', value: goal.indicador, wide: true },
          { label: 'Planejado', value: measure },
          { label: 'Período', value: period(goal) },
          { label: 'Equipe', value: goal.setor?.nome ?? 'Sem equipe' },
          { label: 'Responsável', value: goal.responsavel?.nome ?? 'Sem responsável' },
        ]}
      />

      <Section title="Meios de aferição">
        {goal.rascunho && (
          <p className="text-muted-foreground">
            Meta em rascunho: {signal.phrase}. Não entra no relatório enquanto estiver assim.
          </p>
        )}
        {missing && (
          <p className="font-medium text-warning-strong">
            Falta: comprovação de {missing.titulo}, de {formatDate(missing.data)}.
          </p>
        )}
        {means.length === 0 ? (
          !goal.rascunho && (
            <p className="text-muted-foreground">Nenhum meio de aferição informado.</p>
          )
        ) : (
          <CheckList
            label={`Meios de aferição da ${goalLabel(goal).toLowerCase()}`}
            items={means.map((mean, index) => {
              const received = (files.data?.length ?? goal.comprovacoes) > 0;
              return {
                id: `${index}-${mean}`,
                label: mean,
                done: received && !missing,
                missing: Boolean(missing),
                note: missing
                  ? 'falta: já houve atividade e nada chegou'
                  : received
                    ? undefined
                    : 'nenhuma ainda',
              };
            })}
          />
        )}
      </Section>

      <Section title="Resultados registrados">
        <Results projectId={projectId} goal={goal} />
      </Section>

      {readsFiles && (
        <Section title="Comprovações" count={files.data?.length}>
          {files.isPending ? (
            <Skeleton className="h-12 w-full" aria-hidden="true" />
          ) : files.error && !files.data ? (
            <p role="alert" className="text-destructive">
              Não foi possível carregar as comprovações. Tente de novo.
            </p>
          ) : files.data.length === 0 ? (
            <p className="text-muted-foreground">
              Nenhuma comprovação ligada a esta {goalKind(goal).toLowerCase()}.
            </p>
          ) : (
            <FilesTable
              caption={`Comprovações da ${goalLabel(goal).toLowerCase()}.`}
              files={files.data}
              goals={goals}
              showFolder
              canRemove={canRemoveFile}
              onRemove={onRemoveFile}
            />
          )}
        </Section>
      )}

      <Section title="Atividades ligadas" count={linked?.length}>
        {linked ? (
          <Activities activities={linked} kind={goalKind(goal).toLowerCase()} today={today} />
        ) : (
          <Skeleton className="h-12 w-full" aria-hidden="true" />
        )}
      </Section>
    </div>
  );
}
