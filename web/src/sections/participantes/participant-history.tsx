import { useId } from 'react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate, formatDuration } from '@/lib/br';
import type { ParticipantHistory } from '@/types/participantes';

function activitiesCount(total: number): string {
  return total === 1 ? '1 atividade' : `${total} atividades`;
}

function period(first: string, last: string): string {
  return first === last ? formatDate(first) : `${formatDate(first)} a ${formatDate(last)}`;
}

function Breakdown({
  label,
  items,
}: {
  label: string;
  items: { id: string; title: string; detail: string }[];
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h4 id={id} className="text-xs text-muted-foreground">
        {label}
      </h4>
      <ul aria-labelledby={id} className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id} className="flex min-w-0 flex-col">
            <span className="text-sm font-medium break-words">{item.title}</span>
            <span className="text-xs text-muted-foreground">{item.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Participação com presença confirmada, a carga horária acumulada e se cabe convite. */
export function ParticipantHistorySection({
  history,
  loading,
  failed,
}: {
  history: ParticipantHistory | undefined;
  loading: boolean;
  failed: boolean;
}) {
  return (
    <section aria-labelledby="participacao-da-pessoa" className="flex flex-col gap-3">
      <h3 id="participacao-da-pessoa" className="text-sm font-semibold">
        Participação
      </h3>
      {loading ? (
        <Skeleton aria-label="Carregando a participação" className="h-16 w-full" />
      ) : failed || !history ? (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível carregar a participação. Feche a ficha e tente de novo.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm">
              {`Carga horária acumulada: ${formatDuration(history.cargaHorariaMinutos)}`}
              {history.atividades.length > 0 && ` em ${activitiesCount(history.atividades.length)}`}
            </p>
            {history.contatoAutorizado ? (
              <Badge variant="secondary">Pode receber convite para novas atividades</Badge>
            ) : (
              <Badge variant="outline" className="h-auto max-w-full shrink whitespace-normal">
                Não convidar: sem autorização de comunicados em vigor
              </Badge>
            )}
          </div>
          {history.atividades.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma presença confirmada até agora.</p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Breakdown
                  label="Por projeto"
                  items={history.projetos.map((projeto) => ({
                    id: projeto.id,
                    title: `${projeto.codigo} · ${projeto.titulo}`,
                    detail: `${period(projeto.primeiraData, projeto.ultimaData)} · ${activitiesCount(projeto.atividades)} · ${formatDuration(projeto.cargaHorariaMinutos)}`,
                  }))}
                />
                <Breakdown
                  label="Por modalidade"
                  items={history.modalidades.map((modalidade) => ({
                    id: modalidade.id,
                    title: modalidade.nome,
                    detail: `${activitiesCount(modalidade.atividades)} · ${formatDuration(modalidade.cargaHorariaMinutos)}`,
                  }))}
                />
              </div>
              <Breakdown
                label="Atividades com presença"
                items={history.atividades.map((atividade) => ({
                  id: atividade.id,
                  title: atividade.titulo,
                  detail: `${formatDate(atividade.data)} · ${atividade.projeto.codigo} · ${atividade.modalidade.nome} · ${
                    atividade.cargaHorariaMinutos === null
                      ? 'sem carga horária registrada'
                      : formatDuration(atividade.cargaHorariaMinutos)
                  }`,
                }))}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}
