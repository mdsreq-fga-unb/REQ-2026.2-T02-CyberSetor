'use client';

import Link from 'next/link';
import { KeyRoundIcon, LockIcon, UsersIcon } from 'lucide-react';
import { ApiStatus } from '@/components/api-status';
import { ListError } from '@/components/list/list-states';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { profileLabel } from '@/auth/profiles';
import { useDashboard } from '@/queries/painel';
import { useInstruments } from '@/queries/instrumentos';
import { formatDate } from '@/lib/br';
import type { Perfil } from '@/auth/types';
import { paths } from '@/routes/paths';
import type { Dashboard, Panel } from '@/types/painel';
import {
  DeadlineList,
  OpenRegistrations,
  PanelCard,
  ProjectList,
  SummaryWidget,
  TermList,
  UnownedGoalList,
  UpcomingActivityList,
  WelcomeCard,
} from '../home-widgets';
import { CaptureHome } from '../capture-home';

function count(value: number, one: string, many: string): string {
  return `${value} ${value === 1 ? one : many}`;
}

/** O resumo do dia em uma frase, pelo que pede atenção primeiro. */
export function panelSummary(panel: Panel): string {
  const { metasVencidas, metasVencendo, metasSemResponsavel, minhasMetas } = panel.resumo;
  if (metasVencidas === 0 && metasVencendo === 0 && metasSemResponsavel === 0) {
    return 'Nenhuma meta vencida, com prazo nos próximos 30 dias ou sem responsável. Os prazos estão em dia.';
  }
  const parts = [
    metasVencidas > 0 && count(metasVencidas, 'meta vencida', 'metas vencidas'),
    metasVencendo > 0 && `${count(metasVencendo, 'meta', 'metas')} com prazo nos próximos 30 dias`,
    metasSemResponsavel > 0 && `${count(metasSemResponsavel, 'meta', 'metas')} sem responsável`,
  ].filter(Boolean);
  const list =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}` : parts[0];
  const mine = minhasMetas > 0 ? ` Você responde por ${count(minhasMetas, 'meta', 'metas')}.` : '';
  return `Há ${list}.${mine}`;
}

function firstName(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? nome;
}

/** Cumprimento pela hora local de quem abre a tela. */
export function greetingAt(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

function profileOf(dashboard: Dashboard): string {
  const { perfil, setor } = dashboard.usuario;
  return setor ? `${profileLabel(perfil)} · ${setor.nome}` : profileLabel(perfil);
}

/** Dia da semana e data de hoje, pela data do painel, seguidos do perfil. */
export function subtitleOf(dashboard: Dashboard, hoje?: string): string {
  if (!hoje) return profileOf(dashboard);
  const weekday = WEEKDAYS[new Date(`${hoje}T00:00:00Z`).getUTCDay()];
  return `${weekday}, ${formatDate(hoje)} · ${profileOf(dashboard)}`;
}

const PROJECT_READERS: Perfil[] = [
  'PRESIDENCIA_GESTAO',
  'NUCLEO_PEDAGOGICO',
  'ADMINISTRATIVO_FINANCEIRO',
];

function ProjectsCard() {
  const projects = useInstruments();
  if (projects.isPending || projects.isError) return null;
  const active = projects.data.filter((project) => project.ativo);
  return (
    <PanelCard
      id="projetos"
      title="Projetos"
      description={count(active.length, 'projeto', 'projetos')}
      empty={active.length === 0 ? 'Nenhum projeto cadastrado.' : null}
      className="lg:col-span-12"
    >
      <ProjectList projects={active} />
      <Link
        href={paths.dashboard.instruments}
        className={buttonVariants({ variant: 'link', className: 'mt-2 px-0' })}
      >
        Ver todos
      </Link>
    </PanelCard>
  );
}

function PanelHome({ dashboard, panel }: { dashboard: Dashboard; panel: Panel }) {
  const { resumo } = panel;
  const perfil = dashboard.usuario.perfil;
  const canOpen = ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO'].includes(perfil);
  const deadlines = resumo.metasVencidas + resumo.metasVencendo;
  const readsProjects = PROJECT_READERS.includes(perfil);
  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
      <div className="lg:col-span-8">
        <WelcomeCard
          greeting={greetingAt(new Date())}
          name={firstName(dashboard.usuario.nome)}
          subtitle={subtitleOf(dashboard, panel.hoje)}
          summary={panelSummary(panel)}
          action={
            <Link
              href={paths.dashboard.instruments}
              className={buttonVariants({ variant: 'secondary' })}
            >
              Ver projetos
            </Link>
          }
        />
      </div>
      <div className="lg:col-span-4">
        <OpenRegistrations
          registrations={panel.inscricoesAbertas}
          total={resumo.inscricoesAbertas}
          canOpen={canOpen}
        />
      </div>

      <PanelCard
        id="prazos"
        title="Metas que pedem atenção"
        description={
          deadlines > panel.prazos.length
            ? `Vencidas e com prazo nos próximos 30 dias · ${panel.prazos.length} de ${deadlines}`
            : 'Vencidas e com prazo nos próximos 30 dias'
        }
        empty={panel.prazos.length === 0 ? 'Nenhuma meta pede atenção agora.' : null}
        className={resumo.metasSemResponsavel > 0 ? 'lg:col-span-8' : 'lg:col-span-12'}
      >
        <DeadlineList goals={panel.prazos} hoje={panel.hoje} />
      </PanelCard>
      {resumo.metasSemResponsavel > 0 && (
        <PanelCard
          id="sem-responsavel"
          title="Metas sem responsável"
          description={
            resumo.metasSemResponsavel > panel.semResponsavel.length
              ? `${panel.semResponsavel.length} de ${resumo.metasSemResponsavel}`
              : undefined
          }
          className="lg:col-span-4"
        >
          <UnownedGoalList goals={panel.semResponsavel} />
        </PanelCard>
      )}

      <PanelCard
        id="proximas-atividades"
        title="Próximas atividades"
        description="Nos próximos 30 dias, com a inscrição"
        empty={
          panel.proximasAtividades.length === 0
            ? 'Nenhuma atividade marcada para os próximos 30 dias.'
            : null
        }
        className={readsProjects ? 'lg:col-span-12' : 'lg:col-span-8'}
      >
        <UpcomingActivityList activities={panel.proximasAtividades} />
      </PanelCard>
      {!readsProjects && panel.vigencias.length > 0 && (
        <PanelCard
          id="vigencias"
          title="Vigência dos projetos"
          description="Projetos ativos, do fim mais próximo"
          className="lg:col-span-4"
        >
          <TermList terms={panel.vigencias} hoje={panel.hoje} />
        </PanelCard>
      )}

      {readsProjects && <ProjectsCard />}
    </div>
  );
}

function AdminHome({ dashboard }: { dashboard: Dashboard }) {
  const contas = dashboard.contas!;
  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
      <div className="lg:col-span-12">
        <WelcomeCard
          greeting={greetingAt(new Date())}
          name={firstName(dashboard.usuario.nome)}
          subtitle={subtitleOf(dashboard)}
          summary="Contas da equipe do Instituto e situação do sistema."
          action={
            <Link
              href={paths.dashboard.accounts}
              className={buttonVariants({ variant: 'secondary' })}
            >
              Gerenciar contas
            </Link>
          }
        />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:col-span-12 lg:gap-6">
        <SummaryWidget
          title="Contas ativas"
          value={contas.ativas}
          caption="Pessoas da equipe com acesso"
          icon={UsersIcon}
          tone="primary"
        />
        <SummaryWidget
          title="Aguardando o primeiro acesso"
          value={contas.aguardandoPrimeiroAcesso}
          caption="Ainda com a senha temporária"
          icon={KeyRoundIcon}
          tone="warning"
        />
        <SummaryWidget
          title="Bloqueadas agora"
          value={contas.bloqueadas}
          caption="Por tentativas de acesso erradas"
          icon={LockIcon}
          tone="destructive"
        />
      </div>
      <PanelCard id="sistema" title="Situação do sistema" className="lg:col-span-12">
        <ApiStatus />
      </PanelCard>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando o painel"
      className="grid gap-4 lg:grid-cols-12 lg:gap-6"
    >
      <h1 className="sr-only">Início</h1>
      <Skeleton className="h-48 lg:col-span-8" />
      <Skeleton className="h-48 lg:col-span-4" />
      {[0, 1, 2, 3].map((item) => (
        <Skeleton key={item} className="h-28 lg:col-span-3" />
      ))}
      <Skeleton className="h-64 lg:col-span-8" />
      <Skeleton className="h-64 lg:col-span-4" />
    </div>
  );
}

export function HomeView() {
  const dashboard = useDashboard();

  if (dashboard.isPending) return <HomeSkeleton />;
  if (dashboard.isError) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="sr-only">Início</h1>
        <ListError message="Não foi possível carregar o painel." />
        <Button variant="outline" onClick={() => void dashboard.refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  }

  const data = dashboard.data;
  if (data.usuario.perfil === 'CAPTACAO') {
    return (
      <CaptureHome
        greeting={greetingAt(new Date())}
        name={firstName(data.usuario.nome)}
        subtitle={subtitleOf(data)}
      />
    );
  }
  if (data.painel) return <PanelHome dashboard={data} panel={data.painel} />;
  if (data.contas) return <AdminHome dashboard={data} />;
  return (
    <WelcomeCard
      greeting={greetingAt(new Date())}
      name={firstName(data.usuario.nome)}
      subtitle={subtitleOf(data)}
      summary="O acesso do órgão concedente é de consulta à prestação de contas. Os relatórios aparecem aqui quando forem publicados."
    />
  );
}
