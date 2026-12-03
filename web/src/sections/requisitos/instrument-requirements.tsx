'use client';

import { ListChecksIcon, PlusIcon } from 'lucide-react';
import { ListPagination } from '@/components/list/list-pagination';
import { ListCard, ListEmpty, ListError, TableSkeleton } from '@/components/list/list-states';
import { RowActionsMenu } from '@/components/list/row-actions-menu';
import { usePagination } from '@/components/list/use-pagination';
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
import { useDialogState } from '@/hooks/use-dialog-state';
import { ApiError } from '@/lib/api';
import { useRequirements } from '@/queries/requisitos';
import type { Instrument } from '@/types/instrumentos';
import type { Requirement } from '@/types/requisitos';
import { RequirementFormDialog } from './requirement-form-dialog';

function loadFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'O seu perfil não consulta as exigências do instrumento.';
  }
  return 'Não foi possível carregar as exigências. Tente de novo.';
}

export function InstrumentRequirements({
  instrument,
  canEdit,
}: {
  instrument: Instrument;
  canEdit: boolean;
}) {
  const requirements = useRequirements(instrument.id);
  const pagination = usePagination(requirements.data);
  const form = useDialogState<{ requirement: Requirement | null }>();

  const createButton = canEdit && (
    <Button variant="outline" onClick={() => form.show({ requirement: null })}>
      <PlusIcon data-icon="inline-start" />
      Nova exigência
    </Button>
  );

  return (
    <section className="flex flex-col gap-4" aria-labelledby="requisitos-titulo">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="requisitos-titulo" className="text-lg font-semibold">
            Exigências do instrumento
          </h2>
          <p className="text-sm text-muted-foreground">
            O que o termo obriga além das metas, como relatórios, prestações de contas e identidade
            visual.
          </p>
        </div>
        {requirements.data?.length !== 0 && createButton}
      </div>

      {requirements.error && !requirements.data ? (
        <ListError message={loadFailure(requirements.error)} />
      ) : requirements.data?.length === 0 ? (
        <ListEmpty
          icon={ListChecksIcon}
          title="Nenhuma exigência neste projeto"
          description="Cadastre o que o termo obriga além das metas, se houver. As metas não dependem disso."
          action={createButton || undefined}
        />
      ) : (
        <ListCard>
          <Table aria-busy={requirements.isPending}>
            <TableCaption className="sr-only">
              Exigências do instrumento do processo SEI {instrument.numeroProcesso}.
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className="px-4">
                  Exigência
                </TableHead>
                <TableHead scope="col" className="hidden md:table-cell">
                  Referência
                </TableHead>
                {canEdit && (
                  <TableHead scope="col" className="w-16 px-4">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {requirements.isPending ? (
                <TableSkeleton columns={canEdit ? 3 : 2} />
              ) : (
                pagination.pageRows.map((requirement) => (
                  <TableRow key={requirement.id}>
                    <TableCell className="px-4 py-3 whitespace-normal">
                      <div className="flex flex-col gap-1">
                        <span>{requirement.descricao}</span>
                        {requirement.referencia && (
                          <span className="text-muted-foreground md:hidden">
                            {requirement.referencia}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="hidden whitespace-normal md:table-cell">
                      {requirement.referencia ?? '—'}
                    </TableCell>
                    {canEdit && (
                      <TableCell className="px-4 text-right">
                        <RowActionsMenu
                          label="Ações da exigência"
                          actions={[
                            {
                              label: 'Editar exigência',
                              onSelect: () => form.show({ requirement }),
                            },
                          ]}
                        />
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <ListPagination pagination={pagination} label="Paginação das exigências" />
        </ListCard>
      )}

      <RequirementFormDialog
        open={form.open}
        instrument={instrument}
        requirement={form.value?.requirement ?? null}
        onClose={form.close}
        onSaved={() => toast.add({ type: 'success', title: 'Exigência salva' })}
      />
    </section>
  );
}
