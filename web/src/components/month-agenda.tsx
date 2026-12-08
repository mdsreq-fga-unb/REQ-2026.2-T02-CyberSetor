'use client';

import { cn } from 'cn';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';

export interface AgendaItem {
  id: string;
  /** AAAA-MM-DD */
  date: string;
  title: string;
  detail?: string;
  href?: string;
}

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

const WEEKDAYS = [
  ['dom', 'domingo'],
  ['seg', 'segunda-feira'],
  ['ter', 'terça-feira'],
  ['qua', 'quarta-feira'],
  ['qui', 'quinta-feira'],
  ['sex', 'sexta-feira'],
  ['sáb', 'sábado'],
] as const;

function parts(month: string): [number, number] {
  const [year, monthNumber] = month.split('-').map(Number);
  return [year, monthNumber];
}

/** "2026-11" para "novembro de 2026". */
export function monthLabel(month: string): string {
  const [year, monthNumber] = parts(month);
  return `${MONTHS[monthNumber - 1]} de ${year}`;
}

export function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = parts(month);
  const index = year * 12 + (monthNumber - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** Semanas do mês, de domingo a sábado; `null` nos dias de fora do mês. */
export function monthWeeks(month: string): (string | null)[][] {
  const [year, monthNumber] = parts(month);
  const lead = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= days; day += 1) {
    cells.push(`${month}-${String(day).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

function weekdayOf(date: string): string {
  const [year, monthNumber, day] = date.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(year, monthNumber - 1, day)).getUTCDay()][1];
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Entry({ item, past, compact }: { item: AgendaItem; past: boolean; compact: boolean }) {
  const className = cn(
    'flex w-full flex-col rounded-md border-l-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
    past
      ? 'border-input bg-muted text-muted-foreground'
      : 'border-primary bg-accent text-accent-foreground',
    compact ? 'gap-0.5 px-1.5 py-1 text-xs' : 'min-h-12 justify-center gap-1 px-3 py-2 text-sm',
    item.href && 'hover:bg-secondary',
  );
  const content = (
    <>
      <span className={cn('font-medium', compact && 'line-clamp-2')}>{item.title}</span>
      {item.detail && <span className={cn(compact && 'line-clamp-1')}>{item.detail}</span>}
    </>
  );
  return item.href ? (
    <Link href={item.href} className={className}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

/** Mês em grade a partir de `md`; abaixo disso, lista só dos dias que têm item. */
export function MonthAgenda({
  items,
  today,
  initialMonth,
  label,
  emptyText = (month) => `Nada marcado em ${month}.`,
}: {
  items: readonly AgendaItem[];
  /** AAAA-MM-DD */
  today: string;
  initialMonth?: string;
  label: string;
  emptyText?: (monthLabel: string) => string;
}) {
  const [month, setMonth] = useState(initialMonth ?? today.slice(0, 7));
  const title = capitalize(monthLabel(month));
  const byDay = new Map<string, AgendaItem[]>();
  for (const item of items) {
    if (item.date.slice(0, 7) !== month) continue;
    byDay.set(item.date, [...(byDay.get(item.date) ?? []), item]);
  }
  const days = [...byDay.keys()].sort();
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="text-base font-semibold" aria-live="polite">
          <span className="sr-only">{label}: </span>
          {title}
        </h3>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Mês anterior"
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            <ChevronLeftIcon />
          </Button>
          <Button
            variant="outline"
            onClick={() => setMonth(today.slice(0, 7))}
            disabled={month === today.slice(0, 7)}
          >
            Este mês
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Próximo mês"
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      </div>

      <table className="hidden w-full table-fixed border-collapse overflow-hidden rounded-lg border md:table">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            {WEEKDAYS.map(([short, full]) => (
              <th
                key={short}
                scope="col"
                className="border-b bg-muted px-2 py-1.5 text-left text-xs font-medium text-muted-foreground"
              >
                <abbr title={full} className="no-underline">
                  {short}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(month).map((week) => (
            <tr key={week.find(Boolean)}>
              {week.map((date, index) => (
                <td
                  key={date ?? `vazio-${index}`}
                  className={cn(
                    'h-24 border-r border-b p-1.5 align-top last:border-r-0',
                    !date && 'bg-muted/40',
                  )}
                >
                  {date && (
                    <div className="flex flex-col gap-1">
                      <span
                        className={cn(
                          'self-start text-xs font-medium tabular-nums',
                          date === today
                            ? 'rounded-full bg-primary px-1.5 text-primary-foreground'
                            : 'text-muted-foreground',
                        )}
                      >
                        {Number(date.slice(8))}
                        {date === today && <span className="sr-only"> (hoje)</span>}
                      </span>
                      {byDay.get(date)?.map((item) => (
                        <Entry key={item.id} item={item} past={date < today} compact />
                      ))}
                    </div>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {days.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyText(monthLabel(month))}</p>
      ) : (
        <ol className="flex flex-col gap-4 md:hidden">
          {days.map((date) => (
            <li key={date} className="flex flex-col gap-2">
              <h4 className="text-sm font-medium">
                {capitalize(weekdayOf(date))}, {date.slice(8)}/{date.slice(5, 7)}
                {date === today && ' (hoje)'}
              </h4>
              <ul className="flex flex-col gap-2">
                {byDay.get(date)!.map((item) => (
                  <li key={item.id}>
                    <Entry item={item} past={date < today} compact={false} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
