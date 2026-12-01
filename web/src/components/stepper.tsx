'use client';

import { cn } from 'cn';
import { CheckIcon } from 'lucide-react';

export interface StepperStep {
  label: string;
  description?: string;
}

/**
 * Passos de um fluxo. O passo atual leva `aria-current="step"`; um passo só vira botão quando
 * `canSelect` deixa voltar ou avançar até ele.
 */
export function Stepper({
  steps,
  current,
  label,
  onSelect,
  canSelect = (index) => index <= current,
}: {
  steps: readonly StepperStep[];
  current: number;
  label: string;
  onSelect?: (index: number) => void;
  canSelect?: (index: number) => boolean;
}) {
  return (
    <ol aria-label={label} className="grid grid-cols-2 gap-2 md:grid-cols-4">
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        const selectable = onSelect !== undefined && !active && canSelect(index);
        const content = (
          <>
            <span className="flex items-center gap-2 text-sm font-medium">
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums',
                  active && 'border-primary bg-primary text-primary-foreground',
                  done && 'border-primary text-primary',
                  !active && !done && 'border-input text-muted-foreground',
                )}
              >
                {done ? <CheckIcon className="size-3.5" /> : index + 1}
              </span>
              {step.label}
              {done && <span className="sr-only"> (concluído)</span>}
            </span>
            {step.description && (
              <span className="text-xs text-muted-foreground">{step.description}</span>
            )}
          </>
        );
        const box = cn(
          'flex min-h-12 w-full flex-col items-start gap-1 rounded-lg border px-3 py-2 text-left',
          active ? 'border-primary bg-card ring-1 ring-primary' : 'border-border bg-card',
        );
        return (
          <li key={step.label} aria-current={active ? 'step' : undefined} className="flex">
            {selectable ? (
              <button
                type="button"
                onClick={() => onSelect(index)}
                className={cn(
                  box,
                  'cursor-pointer outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
                )}
              >
                {content}
              </button>
            ) : (
              <div className={box}>{content}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
