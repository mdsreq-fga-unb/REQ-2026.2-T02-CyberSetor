'use client';

import { CheckIcon, MinusIcon } from 'lucide-react';
import { useId } from 'react';
import { cn } from 'cn';

export interface PermissionColumn {
  id: string;
  label: string;
}

export interface PermissionRow {
  id: string;
  label: string;
  /** Texto curto abaixo do item. */
  note?: string;
  /** Colunas cuja chave ligada não desliga; o motivo fica em `note`. */
  lockedOn?: readonly string[];
  values: Record<string, boolean | undefined>;
}

const CHIP =
  'inline-flex min-h-12 items-center gap-1.5 rounded-full border px-3 text-sm font-medium whitespace-nowrap';

function ChipText({ column, on }: { column: PermissionColumn; on: boolean }) {
  return (
    <>
      {on ? (
        <CheckIcon aria-hidden="true" className="size-4 shrink-0" />
      ) : (
        <MinusIcon aria-hidden="true" className="size-4 shrink-0" />
      )}
      {column.label}: {on ? 'vê' : 'não vê'}
    </>
  );
}

/**
 * Tabela de permissões em linhas: uma por item, com uma chave por perfil. Sem edição, as chaves
 * viram texto.
 */
export function PermissionChips({
  rows,
  columns,
  editable,
  pending,
  onToggle,
  label,
}: {
  rows: readonly PermissionRow[];
  columns: readonly PermissionColumn[];
  editable: boolean;
  /** Chave "linha:coluna" sendo gravada. */
  pending?: string | null;
  onToggle?: (rowId: string, columnId: string, next: boolean) => void;
  label: string;
}) {
  const id = useId();
  return (
    <ul aria-label={label} className="divide-y rounded-xl border bg-card">
      {rows.map((row) => (
        <li
          key={row.id}
          className="flex flex-col gap-2 p-4 lg:flex-row lg:items-center lg:justify-between"
        >
          <span className="flex flex-col gap-0.5 lg:max-w-xs">
            <span className="font-medium">{row.label}</span>
            {row.note && (
              <span id={`${id}-${row.id}`} className="text-sm text-muted-foreground">
                {row.note}
              </span>
            )}
          </span>
          <span className="flex flex-wrap gap-2 lg:justify-end">
            {columns.map((column) => {
              const on = row.values[column.id] === true;
              const tone = on
                ? 'border-primary bg-primary/10 text-foreground'
                : 'border-border bg-background text-muted-foreground';
              if (!editable || !onToggle) {
                return (
                  <span key={column.id} className={cn(CHIP, tone)}>
                    <ChipText column={column} on={on} />
                  </span>
                );
              }
              // `disabled` tiraria o foco da chave durante a gravação; `aria-disabled` só trava o clique.
              const saving = pending === `${row.id}:${column.id}`;
              const locked = on && !!row.lockedOn?.includes(column.id);
              return (
                <button
                  key={column.id}
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${row.label}: ${column.label}`}
                  aria-disabled={saving || locked || undefined}
                  aria-describedby={locked && row.note ? `${id}-${row.id}` : undefined}
                  onClick={() => {
                    if (!saving && !locked) onToggle(row.id, column.id, !on);
                  }}
                  className={cn(
                    CHIP,
                    tone,
                    'outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:opacity-60',
                  )}
                >
                  <ChipText column={column} on={on} />
                </button>
              );
            })}
          </span>
        </li>
      ))}
    </ul>
  );
}
