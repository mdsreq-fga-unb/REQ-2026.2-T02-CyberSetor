'use client';

import { ArrowLeftIcon, ExternalLinkIcon, QrCodeIcon, UserPlusIcon, UsersIcon } from 'lucide-react';
import Link from 'next/link';
import { useRef } from 'react';
import { useSession } from '@/auth/hooks/use-session';
import type { Perfil } from '@/auth/types';
import { ListEmpty, ListError } from '@/components/list/list-states';
import { PageHeader } from '@/components/page-header';
import { PhonePreview } from '@/components/phone-preview';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsCount, TabsList, TabsPanel, TabsTab } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import { useDialogState } from '@/hooks/use-dialog-state';
import { useHashTab } from '@/hooks/use-hash-tab';
import { useBreadcrumbs } from '@/layouts/dashboard/breadcrumbs';
import { ApiError } from '@/lib/api';
import { formatActivityWhen, formatDate } from '@/lib/br';
import { useActivities } from '@/queries/atividades';
import { usePublicForm } from '@/queries/inscricao-publica';
import { useRegistration } from '@/queries/inscricoes';
import { useQuestions } from '@/queries/perguntas';
import { useInstrument } from '@/queries/instrumentos';
import { useProject, useProjects } from '@/queries/projetos';
import { paths } from '@/routes/paths';
import { PublicRegistrationPreview } from '@/sections/inscricao-publica/views/public-registration-view';
import { instrumentName } from '@/sections/instrumentos/format';
import type { Activity, ActivityRegistrationStatus } from '@/types/atividades';
import type { Registration } from '@/types/inscricoes';
import { AssistedRegistrationDialog } from '../assisted-registration-dialog';
import { REGISTRATION_TONE_CLASS, registrationLoadFailure, registrationStatus } from '../format';
import { RegistrationConfigForm, type RegistrationConfigValues } from '../registration-form-dialog';
import { RegistrationPeople } from '../registration-list-dialog';
import { previewFormOf } from '../registration-preview';
import { RegistrationShareDialog } from '../registration-share-dialog';
import { RegistrationToggleDialog } from '../registration-toggle-dialog';
import { RegistrationQuestions } from '../registration-questions';

const TABS = ['configurar', 'pagina-publica', 'inscritos'] as const;
type RegistrationTab = (typeof TABS)[number];

const EDITORS: Perfil[] = ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO'];

function loadFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta atividades.';
  }
  return 'Não foi possível carregar a atividade. Tente de novo.';
}

function PreviewSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      <Skeleton className="h-6 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}

function PublishedNotice({
  activity,
  values,
  saved,
}: {
  activity: Activity;
  values: RegistrationConfigValues;
  saved: Registration;
}) {
  const published = usePublicForm(saved.codigoPublico);
  const questions = useQuestions(activity.id);
  return (
    <PublicRegistrationPreview
      form={previewFormOf(activity, values, saved, published.data?.aviso, questions.data)}
    />
  );
}

function ConfigPreview({
  activity,
  values,
  saved,
}: {
  activity: Activity;
  values: RegistrationConfigValues;
  saved: Registration | null;
}) {
  return (
    <PhonePreview label="Prévia da página pública, só para leitura">
      {saved ? (
        <PublishedNotice activity={activity} values={values} saved={saved} />
      ) : (
        <PublicRegistrationPreview form={previewFormOf(activity, values, null, undefined)} />
      )}
    </PhonePreview>
  );
}

function PublishedPage({ registration }: { registration: Registration }) {
  const published = usePublicForm(registration.codigoPublico);
  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-center text-sm text-muted-foreground">
        Como a pessoa vê a página no celular. A prévia não envia inscrição.
      </p>
      <PhonePreview label="Página pública da inscrição, só para leitura">
        {published.data ? (
          <PublicRegistrationPreview form={published.data} />
        ) : published.error ? (
          <ListError message="Não foi possível carregar a página pública. Tente de novo." />
        ) : (
          <PreviewSkeleton />
        )}
      </PhonePreview>
      <a
        href={registration.linkPublico}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-12 items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        <ExternalLinkIcon className="size-4" aria-hidden="true" />
        Abrir a página pública
        <span className="sr-only"> (abre em nova aba)</span>
      </a>
    </div>
  );
}

function Totals({ inscricao }: { inscricao: ActivityRegistrationStatus }) {
  const percent = Math.min(100, Math.round((inscricao.inscritos / inscricao.vagas) * 100));
  const free = Math.max(0, inscricao.vagas - inscricao.inscritos);
  return (
    <section
      aria-labelledby="totais-heading"
      className="flex flex-col gap-3 rounded-lg border bg-card p-4"
    >
      <h2 id="totais-heading" className="text-base font-semibold">
        Inscrições e vagas
      </h2>
      <p className="text-sm tabular-nums">
        Confirmadas{' '}
        <strong>
          {inscricao.inscritos} de {inscricao.vagas}
        </strong>{' '}
        · Aguardando <strong>{inscricao.emEspera}</strong>
      </p>
      <div
        role="img"
        aria-label={`${inscricao.inscritos} de ${inscricao.vagas} vagas confirmadas`}
        className="h-2 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-sm text-muted-foreground">
        {free === 0 ? 'Vagas preenchidas.' : free === 1 ? '1 vaga livre.' : `${free} vagas livres.`}
      </p>
    </section>
  );
}

/** Inscrição da atividade em página própria: configurar, ver a página pública e os inscritos. */
export function ActivityRegistrationView({
  instrumentId,
  projectId,
  activityId,
}: {
  instrumentId: string;
  projectId: string;
  activityId: string;
}) {
  const { session } = useSession();
  const [tab, chooseTab] = useHashTab(TABS);
  const instrument = useInstrument(instrumentId);
  const project = useProject(projectId);
  const parts = useProjects(instrumentId);
  const activities = useActivities(projectId);
  const activity = activities.data?.find((item) => item.id === activityId);
  const perfil = session?.perfil as Perfil | undefined;
  const canConfigure = !!perfil && EDITORS.includes(perfil);
  const seesNames = canConfigure;
  const opensRecord = perfil === 'NUCLEO_PEDAGOGICO';
  const active = instrument.data?.ativo === true;
  const canEdit = canConfigure && active;
  const registration = useRegistration(activityId, canConfigure && !!activity?.inscricao);
  const share = useDialogState<{ initialRegistration?: Registration }>();
  const toggle = useDialogState<Activity>();
  const assisted = useDialogState<Activity>();
  const saveButton = useRef<HTMLButtonElement>(null);

  const singlePart = parts.data?.length === 1;
  const projectName =
    singlePart && instrument.data
      ? instrumentName(instrument.data, project.data?.titulo)
      : project.data?.titulo;
  const projectHref = paths.dashboard.project(instrumentId, projectId);
  const activitiesHref = `${projectHref}#atividades`;

  useBreadcrumbs([
    { label: 'Início', href: paths.dashboard.root },
    { label: 'Projetos', href: paths.dashboard.instruments },
    ...(singlePart || !instrument.data
      ? []
      : [
          {
            label: instrumentName(instrument.data),
            href: paths.dashboard.instrument(instrumentId),
          },
        ]),
    { label: projectName ?? 'Projeto', href: projectHref },
    {
      label: activity
        ? `${activity.titulo}, ${formatDate(activity.data).slice(0, 5)}`
        : 'Atividade',
      href: activitiesHref,
    },
    { label: 'Inscrição' },
  ]);

  const back = (
    <Link
      href={activitiesHref}
      className="flex min-h-12 items-center gap-2 self-start rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
    >
      <ArrowLeftIcon className="size-4 shrink-0" />
      Atividades
    </Link>
  );

  if (activities.error && !activities.data) {
    return (
      <>
        {back}
        <ListError message={loadFailure(activities.error)} />
        <Button variant="outline" className="self-start" onClick={() => void activities.refetch()}>
          Tentar de novo
        </Button>
      </>
    );
  }

  const misplaced = project.data && project.data.instrumentoId !== instrumentId;
  if (misplaced) {
    return (
      <>
        {back}
        <ListError message="Projeto não encontrado." />
      </>
    );
  }

  if (activities.data && !activity) {
    return (
      <>
        {back}
        <ListError message="Atividade não encontrada neste projeto." />
      </>
    );
  }

  if (!activity) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando a inscrição">
        <Skeleton className="h-8 w-full max-w-md" />
        <Skeleton className="h-4 w-full max-w-xs" />
        <Skeleton className="h-12 w-full max-w-lg" />
      </div>
    );
  }

  const status = registrationStatus(activity.inscricao);
  const saved = registration.data ?? null;

  const headerActions = canEdit && activity.inscricao && (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => share.show({})}>
        <QrCodeIcon data-icon="inline-start" />
        Link e QR Code
      </Button>
      <Button variant="outline" onClick={() => toggle.show(activity)}>
        {activity.inscricao.aberta ? 'Encerrar inscrições' : 'Reabrir inscrições'}
      </Button>
    </div>
  );

  return (
    <>
      <div className="flex flex-col gap-3">
        {back}
        <PageHeader
          title={activity.titulo}
          description={`${formatActivityWhen(activity)} · ${activity.local}`}
          action={headerActions || undefined}
        />
        <Badge variant="outline" className={`self-start ${REGISTRATION_TONE_CLASS[status.tone]}`}>
          {status.label}
        </Badge>
      </div>

      {instrument.data && !active && (
        <p className="text-muted-foreground">
          Projeto inativo: a inscrição pode ser consultada, mas não alterada.
        </p>
      )}
      {canConfigure && instrument.isError && !instrument.data && (
        <p role="alert" className="text-destructive">
          Não foi possível carregar os dados do projeto: a inscrição fica só para consulta.
          Recarregue a página.
        </p>
      )}

      <Tabs value={tab} onValueChange={(next: RegistrationTab) => chooseTab(next)}>
        <TabsList aria-label="Telas da inscrição">
          <TabsTab value="configurar">Configurar inscrição</TabsTab>
          <TabsTab value="pagina-publica">Página pública</TabsTab>
          <TabsTab value="inscritos">
            Inscritos
            <TabsCount
              value={
                activity.inscricao
                  ? activity.inscricao.inscritos + activity.inscricao.emEspera
                  : undefined
              }
              label="inscrições"
            />
          </TabsTab>
        </TabsList>

        <TabsPanel value="configurar">
          {!canConfigure ? (
            <p className="text-muted-foreground">
              A configuração da inscrição é da Presidência e Gestão e do Núcleo Pedagógico. O seu
              perfil consulta os totais em Inscritos.
            </p>
          ) : activity.inscricao && registration.isError ? (
            <div className="flex flex-col gap-3">
              <ListError message={registrationLoadFailure(registration.error)} />
              <Button
                variant="outline"
                className="self-start"
                onClick={() => void registration.refetch()}
              >
                Tentar de novo
              </Button>
            </div>
          ) : (
            <RegistrationConfigForm
              activity={activity}
              instrumentAtivo={active}
              submitRef={saveButton}
              onSaved={(result) => {
                toast.add({ type: 'success', title: 'Configuração da inscrição salva' });
                if (!activity.inscricao) share.show({ initialRegistration: result });
              }}
              preview={(values, current) => (
                <ConfigPreview activity={activity} values={values} saved={current} />
              )}
              after={
                activity.inscricao ? (
                  <RegistrationQuestions activityId={activity.id} editable={canEdit} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Depois de abrir a inscrição, dá para incluir perguntas próprias desta atividade.
                  </p>
                )
              }
            />
          )}
        </TabsPanel>

        <TabsPanel value="pagina-publica">
          {!activity.inscricao ? (
            <ListEmpty
              icon={UsersIcon}
              title="Inscrição ainda não aberta"
              description="A página pública passa a existir quando a inscrição é aberta."
              action={
                canEdit ? (
                  <Button onClick={() => chooseTab('configurar')}>Configurar inscrição</Button>
                ) : undefined
              }
            />
          ) : !canConfigure ? (
            <p className="text-muted-foreground">
              O link da página pública fica com quem configura a inscrição.
            </p>
          ) : saved ? (
            <PublishedPage registration={saved} />
          ) : registration.isError ? (
            <ListError message={registrationLoadFailure(registration.error)} />
          ) : (
            <PhonePreview label="Carregando a página pública">
              <PreviewSkeleton />
            </PhonePreview>
          )}
        </TabsPanel>

        {/* A folga no fim deixa rolar a última pessoa para cima do aviso flutuante. */}
        <TabsPanel value="inscritos" className="mb-24">
          {!activity.inscricao ? (
            <ListEmpty
              icon={UsersIcon}
              title="Inscrição ainda não aberta"
              description="Os inscritos aparecem aqui depois que a inscrição for aberta e divulgada."
              action={
                canEdit ? (
                  <Button onClick={() => chooseTab('configurar')}>Configurar inscrição</Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <Totals inscricao={activity.inscricao} />
              {seesNames ? (
                <>
                  {activity.inscricao.aberta && active && (
                    <Button
                      variant="outline"
                      className="self-start"
                      onClick={() => assisted.show(activity)}
                    >
                      <UserPlusIcon data-icon="inline-start" />
                      Nova inscrição presencial
                    </Button>
                  )}
                  <RegistrationPeople
                    activity={activity}
                    editable={active}
                    opensRecord={opensRecord}
                  />
                </>
              ) : (
                <p className="text-muted-foreground">
                  Os nomes de quem se inscreveu ficam com a Gestão e o Núcleo Pedagógico.
                </p>
              )}
            </>
          )}
        </TabsPanel>
      </Tabs>

      <RegistrationShareDialog
        open={share.open}
        activity={activity}
        initialRegistration={share.value?.initialRegistration}
        onClose={share.close}
        // Aberto sozinho depois de salvar: o botão de salvar, desabilitado enquanto salvava, perdeu o foco.
        // O diálogo devolve o foco sem rolar a página, e o botão pode estar abaixo da dobra.
        finalFocus={
          share.value?.initialRegistration
            ? () => {
                const button = saveButton.current;
                button?.scrollIntoView({ block: 'center' });
                return button ?? true;
              }
            : undefined
        }
      />
      <RegistrationToggleDialog
        activity={toggle.open ? (toggle.value ?? null) : null}
        onClose={toggle.close}
        onDone={(message) => toast.add({ type: 'success', title: message })}
      />
      {seesNames && (
        <AssistedRegistrationDialog
          open={assisted.open}
          activity={assisted.value ?? null}
          onClose={assisted.close}
        />
      )}
    </>
  );
}
