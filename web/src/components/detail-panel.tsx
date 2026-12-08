'use client';

import { cn } from 'cn';
import { ArrowLeftIcon, XIcon } from 'lucide-react';
import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';

export const DETAIL_PANEL_MIN_WIDTH = 1100;
const QUERY = `(min-width: ${DETAIL_PANEL_MIN_WIDTH}px)`;

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener('change', onChange);
  return () => mql.removeEventListener('change', onChange);
}

export function useWideDetail(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/** `className` vai na coluna da lista: espaço no fim dela também segura o painel fixo. */
export function DetailLayout({
  children,
  panel,
  className,
}: {
  children: ReactNode;
  panel?: ReactNode;
  className?: string;
}) {
  return (
    <div className="flex items-start gap-4">
      <div className={cn('flex min-w-0 flex-1 flex-col gap-4', className)}>{children}</div>
      {panel}
    </div>
  );
}

/**
 * Painel ao lado da lista a partir de 1100 px; abaixo disso, ocupa a tela inteira com "Voltar".
 * Deve ficar dentro de `DetailLayout`.
 */
export function DetailPanel({
  open,
  label,
  title,
  onClose,
  children,
}: {
  open: boolean;
  /** Linha curta acima do título, por exemplo "Meta 2". */
  label: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const wide = useWideDetail();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open || !wide) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement && !panel.current?.contains(active)) opener.current = active;
    heading.current?.focus();
  }, [open, wide, title]);

  // O painel largo some com o foco dentro: o foco volta a quem o abriu, se nada mais o pegou.
  useEffect(
    () => () => {
      const focused = document.activeElement;
      if (focused && focused !== document.body) return;
      if (opener.current?.isConnected) opener.current.focus();
    },
    [],
  );

  if (!open) return null;

  if (wide) {
    // Fica abaixo da barra superior do layout (h-14, também sticky), com 1rem de folga acima e abaixo.
    return (
      <aside
        ref={panel}
        aria-labelledby={headingId}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && event.currentTarget.contains(event.target as Node)) {
            onClose();
          }
        }}
        className="sticky top-18 flex max-h-[calc(100dvh-5.5rem)] w-[27rem] shrink-0 flex-col overflow-hidden rounded-xl border bg-card text-sm text-card-foreground"
      >
        <div className="flex shrink-0 flex-col gap-2 border-b p-4 pb-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">{label}</span>
            <Button variant="ghost" onClick={onClose}>
              <XIcon data-icon="inline-start" />
              Fechar
            </Button>
          </div>
          <h2
            ref={heading}
            id={headingId}
            tabIndex={-1}
            className="text-lg font-semibold outline-none"
          >
            {title}
          </h2>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">{children}</div>
      </aside>
    );
  }

  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none"
      >
        <div className="flex shrink-0 flex-col gap-1 border-b p-2 pb-3">
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={onClose}>
              <ArrowLeftIcon data-icon="inline-start" />
              Voltar
            </Button>
            <span className="text-muted-foreground">{label}</span>
          </div>
          <SheetTitle className="px-2 text-lg font-semibold">{title}</SheetTitle>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">{children}</div>
      </SheetContent>
    </Sheet>
  );
}
