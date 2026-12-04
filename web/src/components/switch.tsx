'use client';

import { cn } from 'cn';
import { useId, type ReactNode } from 'react';

/**
 * Chave liga-desliga com a palavra de estado ao lado ("Sim" ou "Não"), para não depender só da cor.
 * A linha inteira é o alvo de toque.
 */
export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  onWord = 'Sim',
  offWord = 'Não',
  className,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  onWord?: string;
  offWord?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-rotulo`}
      aria-describedby={description ? `${id}-descricao` : undefined}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'flex min-h-12 w-full items-center justify-between gap-4 rounded-lg border border-border p-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60',
        className,
      )}
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <span id={`${id}-rotulo`} className="text-sm font-medium">
          {label}
        </span>
        {description && (
          <span id={`${id}-descricao`} className="text-sm text-muted-foreground">
            {description}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-2" aria-hidden="true">
        <span className="min-w-7 text-right text-sm">{checked ? onWord : offWord}</span>
        <span
          className={cn(
            'relative inline-flex h-6 w-10 rounded-full border border-input transition-colors',
            checked ? 'border-primary bg-primary' : 'bg-muted',
          )}
        >
          <span
            className={cn(
              'absolute top-0.5 size-4.5 rounded-full bg-background shadow-xs transition-transform',
              checked ? 'translate-x-[1.125rem]' : 'translate-x-0.5',
            )}
          />
        </span>
      </span>
    </button>
  );
}
