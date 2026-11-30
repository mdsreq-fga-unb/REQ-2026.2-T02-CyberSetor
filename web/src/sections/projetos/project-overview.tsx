import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatActivityWhen, formatDate, formatMoney, todayInBrasilia } from '@/lib/br';
import type { Activity } from '@/types/atividades';
import type { Instrument } from '@/types/instrumentos';
import type { Goal } from '@/types/metas';
import { INSTRUMENT_TYPES } from '../instrumentos/format';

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

export function ProjectOverview({
  instrument,
  goals,
  activities,
  onOpenTab,
}: {
  instrument?: Instrument;
  goals?: Goal[];
  activities?: Activity[];
  onOpenTab: (tab: 'metas' | 'atividades') => void;
}) {
  const teams = goals ? teamSummaries(goals) : undefined;
  const upcoming = activities ? upcomingActivities(activities, todayInBrasilia()) : undefined;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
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
    </div>
  );
}
