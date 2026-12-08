'use client';

import { PlusIcon } from 'lucide-react';
import { ListError } from '@/components/list/list-states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
import { useDialogState } from '@/hooks/use-dialog-state';
import { useInstruments } from '@/queries/instrumentos';
import type { Instrument, InstrumentSituation } from '@/types/instrumentos';
import { INSTRUMENT_SITUATIONS, instrumentName } from '../instrumentos/format';
import { InstrumentFormDialog } from '../instrumentos/instrument-form-dialog';
import { InstrumentSituationBadge } from '../instrumentos/instrument-situation-badge';
import { PanelCard, WelcomeCard } from './home-widgets';

const IN_CAPTURE: readonly InstrumentSituation[] = ['APLICADO', 'APROVADO', 'CONTA_ABERTA'];

function CardList({ instruments }: { instruments: Instrument[] }) {
  return (
    <ul className="flex flex-col divide-y">
      {instruments.map((instrument) => (
        <li
          key={instrument.id}
          className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm first:pt-0 last:pb-0"
        >
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium break-words">
              {instrumentName(instrument)}
              {instrument.codigo && (
                <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">
                  {instrument.codigo}
                </span>
              )}
            </span>
            <span className="text-muted-foreground">{instrument.orgaoConcedente}</span>
          </span>
          <InstrumentSituationBadge instrument={instrument} />
        </li>
      ))}
    </ul>
  );
}

/** Contagem por situação, na ordem do caminho do projeto; situação sem projeto não aparece. */
export function countBySituation(
  instruments: Instrument[],
): { situacao: InstrumentSituation; total: number }[] {
  return (Object.keys(INSTRUMENT_SITUATIONS) as InstrumentSituation[])
    .map((situacao) => ({
      situacao,
      total: instruments.filter((instrument) => instrument.situacao === situacao).length,
    }))
    .filter((item) => item.total > 0);
}

/** Início da captação: o que está em captação, o que espera recurso e o retrato por situação. */
export function CaptureHome({
  greeting,
  name,
  subtitle,
}: {
  greeting: string;
  name: string;
  subtitle: string;
}) {
  const instruments = useInstruments();
  const form = useDialogState<null>();
  const all = instruments.data ?? [];
  const capturing = all.filter((instrument) => IN_CAPTURE.includes(instrument.situacao));
  const waiting = all.filter((instrument) => instrument.situacao === 'AGUARDANDO_RECURSO');
  const bySituation = countBySituation(all);

  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
      <div className="lg:col-span-12">
        <WelcomeCard
          greeting={greeting}
          name={name}
          subtitle={subtitle}
          summary="Projetos da proposta enviada à conta aberta, e os aprovados que ainda esperam o recurso."
          action={
            <Button variant="secondary" onClick={() => form.show(null)}>
              <PlusIcon data-icon="inline-start" />
              Novo projeto
            </Button>
          }
        />
      </div>

      {instruments.isPending ? (
        <Skeleton className="h-48 lg:col-span-12" aria-hidden="true" />
      ) : instruments.isError ? (
        <div className="lg:col-span-12">
          <ListError message="Não foi possível carregar os projetos. Tente de novo." />
        </div>
      ) : (
        <>
          <PanelCard
            id="em-captacao"
            title="Em captação"
            description="Aplicado, aprovado e conta aberta"
            empty={capturing.length === 0 ? 'Nenhum projeto em captação.' : null}
            className="lg:col-span-6"
          >
            <CardList instruments={capturing} />
          </PanelCard>
          <PanelCard
            id="aguardando-recurso"
            title="Aprovados aguardando recurso"
            empty={waiting.length === 0 ? 'Nenhum projeto aguardando recurso.' : null}
            className="lg:col-span-6"
          >
            <CardList instruments={waiting} />
          </PanelCard>
          <PanelCard
            id="por-situacao"
            title="Projetos por situação"
            empty={bySituation.length === 0 ? 'Nenhum projeto cadastrado.' : null}
            className="lg:col-span-12"
          >
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {bySituation.map((item) => (
                <div key={item.situacao} className="flex flex-col gap-1 rounded-lg bg-muted p-3">
                  <dt className="text-sm text-muted-foreground">
                    {INSTRUMENT_SITUATIONS[item.situacao]}
                  </dt>
                  <dd className="text-2xl font-semibold tabular-nums">{item.total}</dd>
                </div>
              ))}
            </dl>
          </PanelCard>
        </>
      )}

      <InstrumentFormDialog
        open={form.open}
        instrument={null}
        onClose={form.close}
        onSaved={() => toast.add({ type: 'success', title: 'Projeto salvo' })}
      />
    </div>
  );
}
