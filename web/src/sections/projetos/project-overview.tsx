import { useRouter } from 'next/navigation';
import { useSession } from '@/auth/hooks/use-session';
import type { Perfil } from '@/auth/types';
import { Steps, type Step } from '@/components/steps';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/components/ui/toast';
import { useDialogState } from '@/hooks/use-dialog-state';
import { formatActivityWhen, formatDate, formatMoney, todayInBrasilia } from '@/lib/br';
import { useProject } from '@/queries/projetos';
import { useRequirements } from '@/queries/requisitos';
import { paths } from '@/routes/paths';
import { ActivityFormDialog } from '../atividades/activity-form-dialog';
import { GoalFormDialog } from '../metas/goal-form-dialog';
import { goalLabel, leaves } from '../metas/goal-tree';
import type { Activity } from '@/types/atividades';
import type { Instrument } from '@/types/instrumentos';
import type { Goal } from '@/types/metas';
import { INSTRUMENT_TYPES } from '../instrumentos/format';
import {
  useProjectOverview,
  type MissingEvidence,
  type ProjectOverviewData,
} from './overview-queries';

const NEXT_ACTIVITIES = 5;

export interface TeamSummary {
  id: string;
  nome: string;
  total: number;
  atrasadas: number;
}

export function teamSummaries(goals: Goal[]): TeamSummary[] {
  const groups = new Map<string, TeamSummary>();
  for (const goal of goals) {
    const id = goal.setor?.id ?? '';
    const group = groups.get(id) ?? {
      id,
      nome: goal.setor?.nome ?? 'Sem equipe',
      total: 0,
      atrasadas: 0,
    };
    group.total += 1;
    if (goal.alertaPrazo === 'VENCIDA') group.atrasadas += 1;
    groups.set(id, group);
  }
  return [...groups.values()].sort(
    (a, b) => Number(a.id === '') - Number(b.id === '') || a.nome.localeCompare(b.nome, 'pt-BR'),
  );
}

export function upcomingActivities(activities: Activity[], today: string): Activity[] {
  return activities
    .filter((activity) => activity.data >= today)
    .sort(
      (a, b) =>
        a.data.localeCompare(b.data) || (a.horaInicio ?? '').localeCompare(b.horaInicio ?? ''),
    )
    .slice(0, NEXT_ACTIVITIES);
}

type OverviewTab = 'metas' | 'atividades';

const GOAL_EDITORS: readonly Perfil[] = ['PRESIDENCIA_GESTAO'];
const ACTIVITY_EDITORS: readonly Perfil[] = ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO'];

export interface StepContext {
  perfil: Perfil | undefined;
  active: boolean;
  instrumentId: string | undefined;
  projectId: string | undefined;
  onNewGoal: () => void;
  onEditGoal: (goal: Goal) => void;
  onNewActivity: () => void;
}

function OpenRegistrationButton({ href }: { href: string }) {
  const router = useRouter();
  return <Button onClick={() => router.push(href)}>Abrir</Button>;
}

/** Botão para quem resolve o passo com o projeto ativo; texto para quem não resolve; nada para a Gestão com o projeto inativo. */
function stepAction(
  context: StepContext,
  editors: readonly Perfil[],
  hint: string,
  button: React.ReactNode,
): React.ReactNode {
  if (!context.perfil || !editors.includes(context.perfil)) {
    return (
      <span className="w-full pl-10 text-sm text-muted-foreground sm:w-auto sm:shrink-0 sm:pl-0">
        {hint}
      </span>
    );
  }
  return context.active ? button : null;
}

function evidenceLabel(item: MissingEvidence): string {
  return `${item.numero.includes('.') ? 'Etapa' : 'Meta'} ${item.numero}`;
}

export function firstSteps(goals: Goal[], activities: Activity[], context: StepContext): Step[] {
  const pending = leaves(goals).filter((goal) => goal.rascunho);
  const unteamed = leaves(goals).filter((goal) => goal.setor === null);
  const unregistered = activities.find((activity) => activity.inscricao === null);
  const registrationHref =
    unregistered && context.instrumentId && context.projectId
      ? paths.dashboard.activityRegistration(
          context.instrumentId,
          context.projectId,
          unregistered.id,
        )
      : null;
  return [
    {
      id: 'instrumento',
      title: 'Dados do instrumento',
      description: 'vêm do cadastro do projeto',
      done: true,
    },
    {
      id: 'metas',
      title: 'Cadastrar as metas do plano de trabalho',
      description: 'cada meta com o indicador e o resultado planejado',
      done: goals.length > 0,
      action: stepAction(
        context,
        GOAL_EDITORS,
        'a gestão completa',
        <Button onClick={context.onNewGoal}>Começar</Button>,
      ),
    },
    {
      id: 'meios',
      title: 'Informar meios de aferição e período de cada meta',
      description: 'meta sem esses dados fica em rascunho e não entra no relatório',
      done: goals.length > 0 && pending.length === 0,
      action: stepAction(
        context,
        GOAL_EDITORS,
        'a gestão completa',
        <Button onClick={() => pending[0] && context.onEditGoal(pending[0])}>Completar</Button>,
      ),
    },
    {
      id: 'equipe',
      title: 'Definir a equipe de cada meta',
      description: 'cada meta com a equipe responsável',
      done: goals.length > 0 && unteamed.length === 0,
      action: stepAction(
        context,
        GOAL_EDITORS,
        'a gestão completa',
        <Button onClick={() => unteamed[0] && context.onEditGoal(unteamed[0])}>Completar</Button>,
      ),
    },
    {
      id: 'atividades',
      title: 'Cadastrar as atividades de cada meta',
      description: 'a atividade diz a que meta atende',
      done: activities.length > 0,
      action: stepAction(
        context,
        ACTIVITY_EDITORS,
        'a gestão ou o Núcleo cadastra',
        <Button onClick={context.onNewActivity}>Começar</Button>,
      ),
    },
    {
      id: 'inscricoes',
      title: 'Abrir as inscrições',
      description: 'nas atividades que recebem participantes',
      done: activities.some((activity) => activity.inscricao !== null),
      action: stepAction(
        context,
        ACTIVITY_EDITORS,
        'a gestão ou o Núcleo abre',
        registrationHref && <OpenRegistrationButton href={registrationHref} />,
      ),
    },
  ];
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function Missing() {
  return <span className="text-muted-foreground">não informado</span>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function InstrumentFacts({ instrument }: { instrument: Instrument }) {
  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      <Field label="Tipo">{INSTRUMENT_TYPES[instrument.tipo]}</Field>
      <Field label="Órgão concedente">{instrument.orgaoConcedente || <Missing />}</Field>
      <Field label="Número do instrumento">{instrument.numeroInstrumento || <Missing />}</Field>
      <Field label="Processo SEI">
        {instrument.numeroProcesso ? (
          <span className="break-all">{instrument.numeroProcesso}</span>
        ) : (
          <Missing />
        )}
      </Field>
      <Field label="Vigência">
        {instrument.vigenciaInicio && instrument.vigenciaFim ? (
          `${formatDate(instrument.vigenciaInicio)} a ${formatDate(instrument.vigenciaFim)}`
        ) : (
          <Missing />
        )}
      </Field>
      <Field label="Valor global">
        {instrument.valorGlobal ? formatMoney(instrument.valorGlobal) : <Missing />}
      </Field>
    </dl>
  );
}

function Pending({
  overview,
  onOpenGoal,
  onOpenTab,
}: {
  overview: ProjectOverviewData;
  onOpenGoal: (metaId: string) => void;
  onOpenTab: (tab: OverviewTab) => void;
}) {
  const missing = overview.comprovacoesFaltando;
  const waiting = overview.inscricoesAguardando;
  const waitingTotal = waiting.reduce((total, item) => total + item.aguardando, 0);
  return (
    <>
      {missing.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>
                Comprovações que faltam
                <Badge variant="warning" className="ml-2 tabular-nums">
                  {missing.length}
                </Badge>
              </h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {missing.map((item) => (
                <li
                  key={`${item.metaId}-${item.atividadeId}`}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="font-medium">
                      {evidenceLabel(item)} · {item.metaObjetivo}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {item.atividadeTitulo}, {formatDate(item.atividadeData)}: nada chegou
                    </span>
                  </span>
                  <Button
                    variant="link"
                    aria-label={`Abrir a ${evidenceLabel(item).toLowerCase()}`}
                    onClick={() => onOpenGoal(item.metaId)}
                  >
                    Abrir
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {waiting.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>
                Inscrições aguardando
                <Badge variant="warning" className="ml-2 tabular-nums">
                  {waitingTotal}
                </Badge>
              </h2>
            </CardTitle>
            <CardAction>
              <Button variant="link" onClick={() => onOpenTab('atividades')}>
                Ver atividades
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {waiting.map((item) => (
                <li key={item.atividadeId} className="flex flex-col py-2">
                  <span className="font-medium">{item.atividadeTitulo}</span>
                  <span className="text-sm text-muted-foreground">
                    {formatDate(item.atividadeData)} ·{' '}
                    {plural(item.aguardando, 'aguardando', 'aguardando')}
                    {' · '}
                    {item.vagas === null
                      ? plural(item.confirmadas, 'confirmada', 'confirmadas')
                      : `${item.confirmadas} confirmadas de ${item.vagas} vagas`}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </>
  );
}

export function ProjectOverview({
  projectId,
  instrument,
  goals,
  activities,
  onOpenTab,
  onOpenGoal,
}: {
  projectId?: string;
  instrument?: Instrument;
  goals?: Goal[];
  activities?: Activity[];
  onOpenTab: (tab: OverviewTab) => void;
  onOpenGoal?: (metaId: string) => void;
}) {
  const teams = goals ? teamSummaries(goals) : undefined;
  const upcoming = activities ? upcomingActivities(activities, todayInBrasilia()) : undefined;
  const overview = useProjectOverview(projectId);
  const { session } = useSession();
  const project = useProject(projectId ?? '');
  const requirements = useRequirements(instrument?.id ?? '');
  const goalForm = useDialogState<{ goal: Goal | null }>();
  const activityForm = useDialogState<{ activity: null }>();
  const starting =
    goals &&
    activities &&
    (goals.length === 0 ||
      activities.length === 0 ||
      activities.every((activity) => activity.inscricao === null));

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {starting && (
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>
              <h2>Primeiros passos</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Steps
              label="Primeiros passos do projeto"
              steps={firstSteps(goals, activities, {
                perfil: session?.perfil,
                active: instrument?.ativo === true,
                instrumentId: instrument?.id,
                projectId,
                onNewGoal: () => goalForm.show({ goal: null }),
                onEditGoal: (goal) => goalForm.show({ goal }),
                onNewActivity: () => activityForm.show({ activity: null }),
              })}
            />
          </CardContent>
        </Card>
      )}
      {overview.data && (
        <Pending
          overview={overview.data}
          onOpenGoal={onOpenGoal ?? (() => onOpenTab('metas'))}
          onOpenTab={onOpenTab}
        />
      )}
      {overview.error && !overview.data && (
        <p role="alert" className="text-destructive lg:col-span-2">
          Não foi possível carregar as comprovações que faltam e as inscrições aguardando.
          Recarregue a página.
        </p>
      )}
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Metas por equipe</h2>
          </CardTitle>
          <CardAction>
            <Button variant="link" onClick={() => onOpenTab('metas')}>
              Ver metas
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {!teams ? (
            <p className="text-muted-foreground">Carregando metas…</p>
          ) : teams.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma meta cadastrada.</p>
          ) : (
            <ul className="divide-y">
              {teams.map((team) => (
                <li
                  key={team.id || 'sem-equipe'}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <span className="flex flex-col">
                    <span className="font-medium">{team.nome}</span>
                    <span className="text-sm text-muted-foreground">
                      {plural(team.total, 'meta', 'metas')}
                    </span>
                  </span>
                  {team.atrasadas > 0 ? (
                    <Badge variant="destructive">
                      {plural(team.atrasadas, 'atrasada', 'atrasadas')}
                    </Badge>
                  ) : (
                    <Badge variant="success">No prazo</Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Próximas atividades</h2>
          </CardTitle>
          <CardAction>
            <Button variant="link" onClick={() => onOpenTab('atividades')}>
              Ver atividades
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent>
          {!upcoming ? (
            <p className="text-muted-foreground">Carregando atividades…</p>
          ) : upcoming.length === 0 ? (
            <p className="text-muted-foreground">Nenhuma atividade agendada.</p>
          ) : (
            <ul className="divide-y">
              {upcoming.map((activity) => (
                <li key={activity.id} className="flex flex-col py-2">
                  <span className="font-medium">{activity.titulo}</span>
                  <span className="text-sm text-muted-foreground">
                    {formatActivityWhen(activity)} · {activity.local}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>
            <h2>Dados do instrumento</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {instrument ? (
            <InstrumentFacts instrument={instrument} />
          ) : (
            <p className="text-muted-foreground">Carregando dados do instrumento…</p>
          )}
        </CardContent>
      </Card>

      {project.data && requirements.data && (
        <GoalFormDialog
          open={goalForm.open}
          projectId={project.data.id}
          execution={project.data}
          requirements={requirements.data}
          goal={goalForm.value?.goal ?? null}
          onClose={goalForm.close}
          onSaved={(goal) => toast.add({ type: 'success', title: `${goalLabel(goal)} salva` })}
        />
      )}
      {project.data && (
        <ActivityFormDialog
          open={activityForm.open}
          project={project.data}
          activity={null}
          onClose={activityForm.close}
          onSaved={(activity) =>
            toast.add({ type: 'success', title: `Atividade "${activity.titulo}" salva` })
          }
        />
      )}
    </div>
  );
}
