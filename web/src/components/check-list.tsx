import { CheckIcon, CircleIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from 'cn';

export interface CheckItem {
  id: string;
  label: ReactNode;
  done: boolean;
  note?: ReactNode;
  /** Destaca a nota como falta. */
  missing?: boolean;
  action?: ReactNode;
}

export function CheckList({
  items,
  label,
  showCount = false,
}: {
  items: CheckItem[];
  label: string;
  showCount?: boolean;
}) {
  const done = items.filter((item) => item.done).length;
  return (
    <div className="flex flex-col gap-2">
      {showCount && (
        <p className="text-sm text-muted-foreground">
          {done} de {items.length}
        </p>
      )}
      <ul aria-label={label} className="divide-y rounded-lg border">
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-3 px-3 py-2.5">
            {item.done ? (
              <CheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success" />
            ) : (
              <CircleIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-warning-strong"
              />
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span>
                {item.label}
                <span className="sr-only">{item.done ? ' (atendido)' : ' (pendente)'}</span>
              </span>
              {item.note && (
                <span
                  className={cn(
                    'text-sm',
                    item.missing ? 'font-medium text-warning-strong' : 'text-muted-foreground',
                  )}
                >
                  {item.note}
                </span>
              )}
            </span>
            {item.action}
          </li>
        ))}
      </ul>
    </div>
  );
}
