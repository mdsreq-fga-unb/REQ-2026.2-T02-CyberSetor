import type { ReactNode } from 'react';
import { cn } from 'cn';

export interface Definition {
  label: string;
  value: ReactNode;
  /** Ocupa a linha inteira, para textos longos. */
  wide?: boolean;
}

const COLUMNS = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
} as const;

function absent(value: ReactNode): boolean {
  return value === null || value === undefined || value === false || value === '';
}

export function DefinitionList({
  items,
  columns = 2,
  className,
}: {
  items: Definition[];
  columns?: keyof typeof COLUMNS;
  className?: string;
}) {
  return (
    <dl className={cn('grid gap-x-4 gap-y-3', COLUMNS[columns], className)}>
      {items.map((item) => (
        <div
          key={item.label}
          className={cn('flex min-w-0 flex-col gap-0.5', item.wide && 'sm:col-span-full')}
        >
          <dt className="text-sm text-muted-foreground">{item.label}</dt>
          <dd className="break-words">
            {absent(item.value) ? (
              <span className="text-muted-foreground">não informado</span>
            ) : (
              item.value
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
