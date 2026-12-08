'use client';

import { useRef, useState } from 'react';
import { BarList } from '@/components/bar-list';
import { ListError } from '@/components/list/list-states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/br';
import { useMyIndicators, useProjectIndicators, useSaveMyIndicators } from '@/queries/indicadores';
import type { IndicadorCodigo, IndicatorChoice, ProjectIndicators } from '@/types/indicadores';
import { INDICATOR_LABEL, INDICATOR_NOTE, indicatorBars } from '../indicators';

const MAX_CHOSEN = 5;

function IndicatorCard({ code, data }: { code: IndicadorCodigo; data: ProjectIndicators }) {
  const title = INDICATOR_LABEL[code];
  const note = INDICATOR_NOTE[code];
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground"
    >
      <h3 className="font-semibold">{title}</h3>
      {code === 'INSCRICOES_ABERTAS' ? (
        <p className="text-sm">
          <strong className="text-2xl font-semibold tabular-nums">{data.inscricoesAbertas}</strong>{' '}
          {data.inscricoesAbertas === 1
            ? 'atividade com inscrição aberta'
            : 'atividades com inscrição aberta'}
        </p>
      ) : (
        <BarList label={title} items={indicatorBars(code, data)} />
      )}
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
    </section>
  );
}

function ChoiceForm({ choice, onClose }: { choice: IndicatorChoice; onClose: () => void }) {
  const save = useSaveMyIndicators();
  const [chosen, setChosen] = useState<IndicadorCodigo[]>(choice.indicadores);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (chosen.length === 0) return setError('Escolha pelo menos um indicador.');
    if (chosen.length > MAX_CHOSEN) return setError(`Escolha no máximo ${MAX_CHOSEN} indicadores.`);
    setError(null);
    try {
      await save.mutateAsync(chosen);
      toast.add({ type: 'success', title: 'Indicadores escolhidos salvos' });
      onClose();
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.code === 'INDICATOR_NOT_AVAILABLE'
          ? 'Um dos indicadores escolhidos não está disponível para o seu perfil. Recarregue a página.'
          : 'Não foi possível salvar a escolha. Tente de novo.',
      );
    }
  }

  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <legend className="sr-only">Indicadores que aparecem para você</legend>
      <p className="font-semibold">
        Indicadores que aparecem para você{' '}
        <span className="text-sm font-normal text-muted-foreground">
          · vale só para você, em todos os projetos
        </span>
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {choice.disponiveis.map((code) => (
          <label
            key={code}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-input p-3 text-sm"
          >
            <input
              type="checkbox"
              checked={chosen.includes(code)}
              onChange={(event) =>
                setChosen((current) =>
                  event.target.checked
                    ? choice.disponiveis.filter((item) => item === code || current.includes(item))
                    : current.filter((item) => item !== code),
                )
              }
              className="size-5 shrink-0 accent-primary"
            />
            {INDICATOR_LABEL[code]}
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void submit()} disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar escolha'}
        </Button>
        <Button variant="outline" onClick={onClose} disabled={save.isPending}>
          Cancelar
        </Button>
      </div>
    </fieldset>
  );
}

/** Indicadores do projeto, montados do que já foi registrado; cada pessoa escolhe os seus. */
export function ProjectIndicatorsSection({ projectId }: { projectId: string }) {
  const choice = useMyIndicators();
  const data = useProjectIndicators(projectId);
  const [choosing, setChoosing] = useState(false);
  const chooseButton = useRef<HTMLButtonElement>(null);

  function closeChoice() {
    setChoosing(false);
    chooseButton.current?.focus();
  }

  const loading = choice.isPending || data.isPending;
  const failed = choice.isError || data.isError;

  return (
    <section aria-labelledby="indicadores-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="indicadores-heading" className="text-lg font-semibold">
            Indicadores
          </h2>
          <p className="text-sm text-muted-foreground">
            Montados do que já foi registrado: chamada, inscrições, etapas e comprovações. Sem
            valores financeiros.
            {data.data && ` Atualizado em ${formatDateTime(data.data.geradoEm)}.`}
          </p>
        </div>
        {choice.data && choice.data.disponiveis.length > 0 && (
          <Button
            ref={chooseButton}
            variant="outline"
            aria-expanded={choosing}
            onClick={() => setChoosing((open) => !open)}
          >
            Escolher indicadores
          </Button>
        )}
      </div>

      {choosing && choice.data && <ChoiceForm choice={choice.data} onClose={closeChoice} />}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2" aria-busy="true" aria-label="Carregando">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : failed ? (
        <div className="flex flex-col gap-3">
          <ListError message="Não foi possível carregar os indicadores. Tente de novo." />
          <Button
            variant="outline"
            className="self-start"
            onClick={() => {
              void choice.refetch();
              void data.refetch();
            }}
          >
            Tentar de novo
          </Button>
        </div>
      ) : choice.data.indicadores.length === 0 ? (
        <p className="text-muted-foreground">Nenhum indicador escolhido.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {choice.data.indicadores.map((code) => (
            <IndicatorCard key={code} code={code} data={data.data} />
          ))}
        </div>
      )}
    </section>
  );
}
