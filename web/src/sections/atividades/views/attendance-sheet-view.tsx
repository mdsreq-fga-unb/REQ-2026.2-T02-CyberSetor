'use client';

import { PrinterIcon } from 'lucide-react';
import { ListError } from '@/components/list/list-states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatActivityWhen, formatPhone } from '@/lib/br';
import { useActivities } from '@/queries/atividades';
import { useRegistrationList } from '@/queries/inscricoes';
import { useProject } from '@/queries/projetos';

const EMPTY_ROWS = 5;

/** Folha de presença para imprimir: só nome e telefone de quem tem a vaga confirmada. */
export function AttendanceSheetView({
  projectId,
  activityId,
}: {
  projectId: string;
  activityId: string;
}) {
  const project = useProject(projectId);
  const activities = useActivities(projectId);
  const activity = activities.data?.find((item) => item.id === activityId);
  const list = useRegistrationList(activityId, '');

  if (project.error || activities.error || list.error || (activities.data && !activity)) {
    return <ListError message="Não foi possível montar a folha de presença. Tente de novo." />;
  }
  if (!project.data || !activity || !list.data) {
    return (
      <div className="flex flex-col gap-3" aria-hidden="true">
        <Skeleton className="h-8 w-full max-w-md" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const confirmed = list.data.inscricoes
    .filter((person) => person.situacao === 'CONFIRMADA')
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  return (
    <article className="flex flex-col gap-6 print:gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <header className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold">Folha de presença</h1>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Projeto</dt>
            <dd>
              {project.data.codigo} · {project.data.titulo}
            </dd>
            <dt className="text-muted-foreground">Atividade</dt>
            <dd>{activity.titulo}</dd>
            <dt className="text-muted-foreground">Data</dt>
            <dd>{formatActivityWhen(activity)}</dd>
            <dt className="text-muted-foreground">Local</dt>
            <dd>{activity.local}</dd>
          </dl>
        </header>
        <Button onClick={() => window.print()} className="print:hidden">
          <PrinterIcon data-icon="inline-start" />
          Imprimir
        </Button>
      </div>

      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Pessoas com vaga confirmada, em ordem alfabética.</caption>
        <thead>
          <tr>
            <th scope="col" className="w-10 border border-border px-2 py-2 text-left">
              Nº
            </th>
            <th scope="col" className="border border-border px-2 py-2 text-left">
              Nome
            </th>
            <th scope="col" className="w-40 border border-border px-2 py-2 text-left">
              Telefone
            </th>
            <th scope="col" className="w-2/5 border border-border px-2 py-2 text-left">
              Assinatura
            </th>
          </tr>
        </thead>
        <tbody>
          {confirmed.map((person, index) => (
            <tr key={person.id} className="break-inside-avoid">
              <td className="border border-border px-2 py-3">{index + 1}</td>
              <td className="border border-border px-2 py-3">{person.nome}</td>
              <td className="border border-border px-2 py-3 whitespace-nowrap">
                {formatPhone(person.telefone)}
              </td>
              <td className="border border-border px-2 py-3" />
            </tr>
          ))}
          {Array.from({ length: EMPTY_ROWS }, (_, row) => (
            <tr key={`vazia-${row}`} className="break-inside-avoid" aria-hidden="true">
              <td className="border border-border px-2 py-3">{confirmed.length + row + 1}</td>
              <td className="border border-border px-2 py-3" />
              <td className="border border-border px-2 py-3" />
              <td className="border border-border px-2 py-3" />
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-muted-foreground">
        {confirmed.length} {confirmed.length === 1 ? 'pessoa confirmada' : 'pessoas confirmadas'}.
        As linhas em branco servem para quem vier sem inscrição.
      </p>
    </article>
  );
}
