import { cn } from 'cn';
import type { ReactNode } from 'react';

/**
 * Prévia só de leitura em moldura de celular. O conteúdo fica `inert`; a área rola pelo teclado
 * porque recebe foco.
 */
export function PhonePreview({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'mx-auto w-full max-w-[400px] rounded-[1.75rem] border border-border bg-muted p-2',
        className,
      )}
    >
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className="max-h-[680px] overflow-y-auto rounded-[1.25rem] border border-border bg-background p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <div inert>{children}</div>
      </div>
    </div>
  );
}
