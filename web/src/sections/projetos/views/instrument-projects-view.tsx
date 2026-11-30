'use client';

import { ArrowLeftIcon, ChevronRightIcon, FolderKanbanIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { useSession } from '@/auth/hooks/use-session';
import { SITUATION_EDITORS } from '@/auth/profiles';
import { ListPagination } from '@/components/list/list-pagination';
import { ListCard, ListEmpty, ListError, TableSkeleton } from '@/components/list/list-states';
import { RowActionsMenu } from '@/components/list/row-actions-menu';
import { usePagination } from '@/components/list/use-pagination';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { useDialogState } from '@/hooks/use-dialog-state';
import { useBreadcrumbs } from '@/layouts/dashboard/breadcrumbs';
import { ApiError } from '@/lib/api';
import { useInstrument } from '@/queries/instrumentos';
import { useProjects } from '@/queries/projetos';
import { paths } from '@/routes/paths';
import type { Instrument } from '@/types/instrumentos';
import type { Project } from '@/types/projetos';
import { InstrumentRequirements } from '../../requisitos/instrument-requirements';
import { formatDate } from '@/lib/br';
import { INSTRUMENT_TYPES, instrumentName } from '../../instrumentos/format';
import { InstrumentSituationBadge } from '../../instrumentos/instrument-situation-badge';
import { InstrumentSituationDialog } from '../../instrumentos/instrument-situation-dialog';
import { InstrumentDocument } from '../../instrumentos/instrument-document';
import { ProjectFormDialog } from '../project-form-dialog';

function loadFailure(error: unknown, subject: string): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta projetos.';
  }
  if (error instanceof ApiError && error.status === 404) return 'Projeto não encontrado.';
  return `Não foi possível carregar ${subject}. Tente de novo.`;
}

function period(start: string, end: string): string {
  return `${formatDate(start)} a ${formatDate(end)}`;
}

function Coordinator({ project }: { project: Project }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      {project.coordenador.nome}
      {!project.coordenador.ativo && <Badge variant="outline">Conta desativada</Badge>}
    </span>
  );
}

function InstrumentSummary({ instrument }: { instrument: Instrument }) {
  return (
    <div className="flex flex-col gap-1 text-muted-foreground">
      <span>
        {[instrument.codigo, INSTRUMENT_TYPES[instrument.tipo], instrument.orgaoConcedente]
          .filter(Boolean)
          .join(' · ')}
      </span>
      {instrument.numeroInstrumento && <span>Instrumento nº {instrument.numeroInstrumento}</span>}
      <span className="break-all">Processo SEI {instrument.numeroProcesso}</span>
      <span>Vigência {period(instrument.vigenciaInicio, instrument.vigenciaFim)}</span>
      <span className="flex flex-wrap items-center gap-1.5">
        <InstrumentSituationBadge instrument={instrument} />
        {!instrument.ativo && <Badge variant="outline">Inativo</Badge>}
      </span>
      {instrument.situacaoObservacao && <span>{instrument.situacaoObservacao}</span>}
    </div>
  );
}

/** Com este parâmetro a página lista a parte única em vez de abrir direto a página dela. */
export const PARTS_PARAM = 'partes';

const noSubscription = () => () => {};

export function InstrumentProjectsView({ instrumentId }: { instrumentId: string }) {
  const { session } = useSession();
  const router = useRouter();
  const instrument = useInstrument(instrumentId);
  const projects = useProjects(instrumentId);
  const pagination = usePagination(projects.data);
  const listParts = useSyncExternalStore(
    noSubscription,
    () => new URLSearchParams(window.location.search).has(PARTS_PARAM),
    () => true,
  );
  const single = projects.data?.length === 1 ? projects.data[0] : undefined;
  const redirecting = !!single && !listParts;
  const form = useDialogState<{ project: Project | null }>();
  const situation = useDialogState<Instrument>();
  const canChangeSituation = !!session && SITUATION_EDITORS.includes(session.perfil);
  const canEdit = session?.perfil === 'PRESIDENCIA_GESTAO' && instrument.data?.ativo === true;
  const description = 'Partes do projeto.';
  const title = instrument.data
    ? instrumentName(instrument.data, projects.data?.[0]?.titulo)
    : 'Projeto';

  useBreadcrumbs([
    { label: 'Início', href: paths.dashboard.root },
    { label: 'Projetos', href: paths.dashboard.instruments },
    { label: title },
  ]);

  useEffect(() => {
    if (single && !listParts) router.replace(paths.dashboard.project(instrumentId, single.id));
  }, [single, listParts, router, instrumentId]);

  const back = (
    <Link
      href={paths.dashboard.instruments}
      className={buttonVariants({ variant: 'ghost', className: 'self-start' })}
    >
      <ArrowLeftIcon data-icon="inline-start" />
      Projetos
    </Link>
  );

  if (instrument.error && !instrument.data) {
    return (
      <>
        {back}
        <ListError message={loadFailure(instrument.error, 'o projeto')} />
      </>
    );
  }

  const createButton = canEdit && (
    <Button onClick={() => form.show({ project: null })}>
      <PlusIcon data-icon="inline-start" />
      Nova parte
    </Button>
  );

  const headerActions = (canEdit || canChangeSituation) && instrument.data && (
    <div className="flex flex-wrap gap-2">
      {canChangeSituation && (
        <Button variant="outline" onClick={() => situation.show(instrument.data)}>
          Mudar situação
        </Button>
      )}
      {createButton}
    </div>
  );

  if (redirecting) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <Skeleton className="h-8 w-full max-w-md" />
        <Skeleton className="h-4 w-full max-w-xs" />
      </div>
    );
  }

  return (
    <>
      {instrument.data ? (
        <div className="flex flex-col gap-3">
          <PageHeader title={title} action={headerActions} />
          <InstrumentSummary instrument={instrument.data} />
        </div>
      ) : (
        <div className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-8 w-full max-w-md" />
          <Skeleton className="h-4 w-full max-w-xs" />
        </div>
      )}

      {instrument.data && !instrument.data.ativo && (
        <p className="text-muted-foreground">
          Projeto inativo: não recebe nem altera exigências nem partes.
        </p>
      )}
      <h2 className="text-lg font-semibold">Partes do projeto</h2>

      {projects.error && !projects.data ? (
        <ListError message={loadFailure(projects.error, 'as partes do projeto')} />
      ) : projects.data?.length === 0 ? (
        <ListEmpty
          icon={FolderKanbanIcon}
          title="Nenhuma parte neste projeto"
          description="Cadastre cada parte com código, título, coordenação e período de execução."
          action={createButton || undefined}
        />
      ) : (
        <ListCard>
          <Table aria-busy={projects.isPending}>
            <TableCaption className="sr-only">{description}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="px-4">
                  Parte
                </TableHead>
                <TableHead scope="col" className="hidden md:table-cell">
                  Coordenação
                </TableHead>
                <TableHead scope="col" className="hidden md:table-cell">
                  Execução
                </TableHead>
                {canEdit && (
                  <TableHead scope="col" className="w-16 px-4">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.isPending ? (
                <TableSkeleton columns={canEdit ? 4 : 3} />
              ) : (
                pagination.pageRows.map((project) => (
                  <TableRow key={project.id} className="relative cursor-pointer">
                    <TableCell className="px-4 py-3 whitespace-normal">
                      <div className="flex flex-col gap-1">
                        {/* O link cobre a linha inteira; o menu de ações fica por cima dele. */}
                        <Link
                          href={paths.dashboard.project(instrumentId, project.id)}
                          className="inline-flex min-h-12 items-center gap-1 self-start font-medium underline-offset-4 outline-none after:absolute after:inset-0 hover:underline focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                        >
                          <span>
                            {project.codigo} · {project.titulo}
                          </span>
                          <ChevronRightIcon
                            aria-hidden="true"
                            className="size-4 shrink-0 text-muted-foreground"
                          />
                        </Link>
                        <span className="text-muted-foreground md:hidden">
                          <Coordinator project={project} />
                        </span>
                        <span className="text-muted-foreground md:hidden">
                          {period(project.inicio, project.fim)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden whitespace-normal md:table-cell">
                      <Coordinator project={project} />
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {period(project.inicio, project.fim)}
                    </TableCell>
                    {canEdit && (
                      <TableCell className="relative z-10 px-4 text-right">
                        <RowActionsMenu
                          label={`Ações da parte ${project.codigo}`}
                          actions={[
                            {
                              label: 'Abrir parte',
                              onSelect: () =>
                                router.push(paths.dashboard.project(instrumentId, project.id)),
                            },
                            { label: 'Editar parte', onSelect: () => form.show({ project }) },
                          ]}
                        />
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <ListPagination pagination={pagination} label="Paginação das partes do projeto" />
        </ListCard>
      )}

      {instrument.data && <InstrumentRequirements instrument={instrument.data} canEdit={canEdit} />}
      {instrument.data && <InstrumentDocument instrument={instrument.data} canEdit={canEdit} />}

      {instrument.data && (
        <ProjectFormDialog
          open={form.open}
          instrument={instrument.data}
          project={form.value?.project ?? null}
          onClose={form.close}
          onSaved={(project) =>
            toast.add({ type: 'success', title: `Parte ${project.codigo} salva` })
          }
        />
      )}
      <InstrumentSituationDialog
        open={situation.open}
        instrument={situation.value}
        onClose={situation.close}
        onChanged={() => toast.add({ type: 'success', title: 'Situação atualizada' })}
      />
    </>
  );
}
