import type { ReactNode } from 'react';
import {
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export interface MatrixColumn {
  key: string;
  label: string;
  /** Coluna mais larga, para textos como a descrição e os meios. */
  wide?: boolean;
}

export interface MatrixRow {
  id: string;
  cells: Record<string, ReactNode>;
  action?: ReactNode;
}

export interface MatrixGroup {
  id: string;
  title: ReactNode;
  aside?: ReactNode;
  rows: MatrixRow[];
  /** Ações do grupo, abaixo das linhas. */
  footer?: ReactNode;
}

/**
 * Linhas agrupadas, colunas por assunto. No computador é tabela; no celular cada linha vira um
 * cartão com rótulo e valor.
 */
export function MatrixTable({
  caption,
  columns,
  groups,
  withActions = false,
}: {
  caption: string;
  columns: MatrixColumn[];
  groups: MatrixGroup[];
  withActions?: boolean;
}) {
  const span = columns.length + (withActions ? 1 : 0);
  return (
    <>
      <div
        role="region"
        aria-label={caption}
        tabIndex={0}
        className="relative hidden w-0 min-w-full overflow-x-auto rounded-xl border outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:block"
      >
        <table data-slot="table" className="w-full caption-bottom text-sm">
          <TableCaption className="sr-only">{caption}</TableCaption>
          <TableHeader>
            <TableRow>
              {columns.map((column, index) => (
                <TableHead
                  key={column.key}
                  scope="col"
                  className={index === 0 ? 'w-16 px-4' : column.wide ? 'min-w-56' : undefined}
                >
                  {column.label}
                </TableHead>
              ))}
              {withActions && (
                <TableHead scope="col" className="w-24 px-4">
                  <span className="sr-only">Ações</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          {groups.map((group) => (
            <TableBody key={group.id}>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead
                  scope="rowgroup"
                  colSpan={span}
                  className="px-4 py-2 font-semibold whitespace-normal"
                >
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span>{group.title}</span>
                    {group.aside && (
                      <span className="text-sm font-normal text-muted-foreground">
                        {group.aside}
                      </span>
                    )}
                  </span>
                </TableHead>
              </TableRow>
              {group.rows.map((row) => (
                <TableRow key={row.id}>
                  {columns.map((column, index) => (
                    <TableCell
                      key={column.key}
                      className={
                        index === 0
                          ? 'px-4 align-top font-mono tabular-nums'
                          : 'align-top whitespace-normal'
                      }
                    >
                      {row.cells[column.key]}
                    </TableCell>
                  ))}
                  {withActions && (
                    <TableCell className="px-4 text-right align-top">{row.action}</TableCell>
                  )}
                </TableRow>
              ))}
              {group.footer && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={span} className="px-4">
                    {group.footer}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          ))}
        </table>
      </div>

      <div className="flex flex-col gap-4 md:hidden">
        {groups.map((group) => (
          <section
            key={group.id}
            aria-label={typeof group.title === 'string' ? group.title : undefined}
            className="flex flex-col gap-2"
          >
            <h3 className="font-semibold">
              {group.title}
              {group.aside && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  {group.aside}
                </span>
              )}
            </h3>
            <ul className="flex flex-col gap-2">
              {group.rows.map((row) => (
                <li key={row.id} className="flex flex-col gap-2 rounded-lg border p-3 text-sm">
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                    {columns.map((column) => (
                      <div key={column.key} className="contents">
                        <dt className="text-muted-foreground">{column.label}</dt>
                        <dd className="min-w-0 break-words">{row.cells[column.key]}</dd>
                      </div>
                    ))}
                  </dl>
                  {row.action && <div className="flex justify-end">{row.action}</div>}
                </li>
              ))}
            </ul>
            {group.footer}
          </section>
        ))}
      </div>
    </>
  );
}
