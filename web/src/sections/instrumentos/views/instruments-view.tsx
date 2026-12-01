'use client';

import { FileTextIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from '@/auth/hooks/use-session';
import { ListPagination } from '@/components/list/list-pagination';
import { ListCard, ListEmpty, ListError, TableSkeleton } from '@/components/list/list-states';
import { RowActionsMenu } from '@/components/list/row-actions-menu';
import { usePagination } from '@/components/list/use-pagination';
import { PageHeader } from '@/components/page-header';
import { useDialogState } from '@/hooks/use-dialog-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { ApiError } from '@/lib/api';
import { useInstruments } from '@/queries/instrumentos';
import { paths } from '@/routes/paths';
import { SITUATION_EDITORS } from '@/auth/profiles';
import type { Instrument, SavedInstrument } from '@/types/instrumentos';
import { formatDate, formatMoney } from '@/lib/br';
import { INSTRUMENT_TYPES, instrumentName } from '../format';
import { InstrumentFormDialog } from '../instrument-form-dialog';
import { InstrumentSituationBadge } from '../instrument-situation-badge';
import { InstrumentSituationDialog } from '../instrument-situation-dialog';

const DESCRIPTION = 'Projetos financiados do Instituto e os instrumentos que os celebram.';

function loadFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta projetos.';
  }
  return 'Não foi possível carregar os projetos. Tente de novo.';
}

function term(instrument: Instrument): string {
  return `${formatDate(instrument.vigenciaInicio)} a ${formatDate(instrument.vigenciaFim)}`;
}

function StatusBadges({ instrument }: { instrument: Instrument }) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <InstrumentSituationBadge instrument={instrument} />
      {!instrument.ativo && <Badge variant="outline">Inativo</Badge>}
      {instrument.documentoFormalEm === null && (
        <Badge variant="outline">Sem documento formal</Badge>
      )}
    </span>
  );
}

export function InstrumentsView() {
  const { session } = useSession();
  const router = useRouter();
  const canEdit = session?.perfil === 'PRESIDENCIA_GESTAO';
  const instruments = useInstruments();
  const pagination = usePagination(instruments.data);
  const canChangeSituation = !!session && SITUATION_EDITORS.includes(session.perfil);
  const form = useDialogState<{ instrument: Instrument | null }>();
  const situation = useDialogState<Instrument>();

  function saved({ instrumento, numeroProcessoRepetido }: SavedInstrument) {
    const created = !form.value?.instrument;
    const next = created ? 'Agora anexe o documento formal que o celebra.' : undefined;
    toast.add(
      numeroProcessoRepetido
        ? {
            type: 'warning',
            title: 'Projeto salvo',
            description: [
              `Outro projeto já usa o processo SEI ${instrumento.numeroProcesso}.`,
              next,
            ]
              .filter(Boolean)
              .join(' '),
          }
        : { type: 'success', title: 'Projeto salvo', description: next },
    );
    if (created) router.push(paths.dashboard.instrument(instrumento.id));
  }

  const createButton = canEdit && (
    <Button onClick={() => form.show({ instrument: null })}>
      <PlusIcon data-icon="inline-start" />
      Novo projeto
    </Button>
  );

  return (
    <>
      <PageHeader title="Projetos" description={DESCRIPTION} action={createButton} />

      {instruments.error && !instruments.data ? (
        <ListError message={loadFailure(instruments.error)} />
      ) : instruments.data?.length === 0 ? (
        <ListEmpty
          icon={FileTextIcon}
          title="Nenhum projeto cadastrado"
          description="Cadastre cada projeto com o termo, o edital ou a emenda que o financia."
          action={createButton || undefined}
        />
      ) : (
        <ListCard>
          <Table aria-busy={instruments.isPending}>
            <TableCaption className="sr-only">{DESCRIPTION}</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="px-4">
                  Projeto
                </TableHead>
                <TableHead scope="col" className="hidden px-4 text-right md:table-cell">
                  Valor global
                </TableHead>
                <TableHead scope="col" className="hidden md:table-cell">
                  Vigência
                </TableHead>
                <TableHead scope="col" className="hidden md:table-cell">
                  Situação
                </TableHead>
                <TableHead scope="col" className="w-16 px-4">
                  <span className="sr-only">Ações</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {instruments.isPending ? (
                <TableSkeleton columns={5} />
              ) : (
                pagination.pageRows.map((instrument) => (
                  <TableRow key={instrument.id}>
                    <TableCell className="px-4 py-3 whitespace-normal">
                      <div className="flex flex-col gap-1">
                        <Link
                          href={paths.dashboard.instrument(instrument.id)}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {instrumentName(instrument)}
                        </Link>
                        <span className="text-muted-foreground">
                          {[
                            instrument.codigo,
                            INSTRUMENT_TYPES[instrument.tipo],
                            instrument.orgaoConcedente,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        <span className="break-all text-muted-foreground">
                          Processo SEI {instrument.numeroProcesso}
                        </span>
                        <span className="md:hidden">
                          {formatMoney(instrument.valorGlobal)} · {term(instrument)}
                        </span>
                        <span className="md:hidden">
                          <StatusBadges instrument={instrument} />
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden px-4 text-right tabular-nums md:table-cell">
                      {formatMoney(instrument.valorGlobal)}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{term(instrument)}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <StatusBadges instrument={instrument} />
                    </TableCell>
                    <TableCell className="px-4 text-right">
                      <RowActionsMenu
                        label={`Ações do projeto ${instrumentName(instrument)}`}
                        actions={[
                          {
                            label: 'Abrir projeto',
                            onSelect: () => router.push(paths.dashboard.instrument(instrument.id)),
                          },
                          ...(canEdit
                            ? [
                                {
                                  label: 'Editar projeto',
                                  onSelect: () => form.show({ instrument }),
                                },
                              ]
                            : []),
                          ...(canChangeSituation
                            ? [
                                {
                                  label: 'Mudar situação',
                                  onSelect: () => situation.show(instrument),
                                },
                              ]
                            : []),
                        ]}
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <ListPagination pagination={pagination} label="Paginação dos projetos" />
        </ListCard>
      )}

      <InstrumentFormDialog
        open={form.open}
        instrument={form.value?.instrument ?? null}
        onClose={form.close}
        onSaved={saved}
      />
      <InstrumentSituationDialog
        open={situation.open}
        instrument={situation.value}
        onClose={situation.close}
        onChanged={() => toast.add({ type: 'success', title: 'Situação atualizada' })}
      />
    </>
  );
}
