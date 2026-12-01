'use client';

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

export function DetailLayout({ children, panel }: { children: ReactNode; panel?: ReactNode }) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-4">{children}</div>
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

  useEffect(() => {
    if (open && wide) heading.current?.focus();
  }, [open, wide, title]);

  if (!open) return null;

  if (wide) {
    return (
      <aside
        aria-labelledby={headingId}
        className="sticky top-4 flex max-h-[calc(100dvh-2rem)] w-[27rem] shrink-0 flex-col gap-4 overflow-y-auto rounded-xl border bg-card p-4 text-sm text-card-foreground"
      >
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
        {children}
      </aside>
    );
  }

  return (
    <Sheet open onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-none"
      >
        <div className="flex items-center gap-2 border-b p-2">
          <Button variant="ghost" onClick={onClose}>
            <ArrowLeftIcon data-icon="inline-start" />
            Voltar
          </Button>
          <span className="text-muted-foreground">{label}</span>
        </div>
        <div className="flex flex-col gap-4 p-4">
          <SheetTitle className="text-lg font-semibold">{title}</SheetTitle>
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
