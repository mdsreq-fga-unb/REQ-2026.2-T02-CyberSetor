import { CheckIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from 'cn';

export interface Step {
  id: string;
  title: string;
  description?: string;
  done: boolean;
  /** Aparece só no próximo passo. */
  action?: ReactNode;
}

export function Steps({ steps, label }: { steps: Step[]; label: string }) {
  const next = steps.findIndex((step) => !step.done);
  return (
    <ol aria-label={label} className="divide-y">
      {steps.map((step, index) => {
        const current = index === next;
        return (
          <li
            key={step.id}
            aria-current={current ? 'step' : undefined}
            className="flex flex-wrap items-center gap-3 py-3"
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold tabular-nums',
                step.done && 'border-transparent bg-success text-success-foreground',
                current && 'border-transparent bg-primary text-primary-foreground',
                !step.done && !current && 'border-input',
              )}
            >
              {step.done ? <CheckIcon className="size-4" /> : index + 1}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={cn(current && 'font-medium')}>
                {step.title}
                <span className="sr-only">
                  {step.done ? ' (feito)' : current ? ' (próximo passo)' : ''}
                </span>
              </span>
              {step.description && (
                <span className="text-sm text-muted-foreground">{step.description}</span>
              )}
            </span>
            {current && step.action}
          </li>
        );
      })}
    </ol>
  );
}
