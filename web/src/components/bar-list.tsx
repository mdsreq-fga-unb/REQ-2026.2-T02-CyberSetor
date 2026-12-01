import { cn } from 'cn';

export type BarTone = 'chart-1' | 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5' | 'success';

export interface BarItem {
  id: string;
  label: string;
  value: number;
  /** Referência da barra cheia, como as vagas ou os confirmados; sem ela, vale o maior valor. */
  max?: number;
  /** O valor por extenso, que dispensa a cor e o tamanho da barra. */
  text: string;
  tone?: BarTone;
}

const TONE: Record<BarTone, string> = {
  'chart-1': 'bg-chart-1',
  'chart-2': 'bg-chart-2',
  'chart-3': 'bg-chart-3',
  'chart-4': 'bg-chart-4',
  'chart-5': 'bg-chart-5',
  success: 'bg-success',
};

export function barWidth(item: BarItem, largest: number): number {
  const reference = item.max ?? largest;
  if (reference <= 0 || item.value <= 0) return 0;
  return Math.max(2, Math.min(100, Math.round((item.value / reference) * 100)));
}

/** Rótulo, barra e valor em texto: legível sem a cor e sem a barra. */
export function BarList({
  items,
  label,
  emptyText = 'Sem dados ainda.',
}: {
  items: readonly BarItem[];
  label: string;
  emptyText?: string;
}) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  const largest = Math.max(1, ...items.map((item) => item.max ?? item.value));
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {items.map((item) => (
        <li
          key={item.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto]"
        >
          <span className="min-w-0 truncate text-sm" title={item.label}>
            {item.label}
          </span>
          <span
            aria-hidden="true"
            className="col-span-2 row-start-2 h-2 overflow-hidden rounded-full bg-muted sm:col-span-1 sm:row-start-1 sm:col-start-2"
          >
            <span
              className={cn('block h-full rounded-full', TONE[item.tone ?? 'chart-1'])}
              style={{ width: `${barWidth(item, largest)}%` }}
            />
          </span>
          <span className="text-right text-sm font-medium tabular-nums sm:col-start-3">
            {item.text}
          </span>
        </li>
      ))}
    </ul>
  );
}
