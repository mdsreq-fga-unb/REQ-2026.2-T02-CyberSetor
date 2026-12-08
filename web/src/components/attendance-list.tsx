'use client';

import { useId, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export interface AttendancePerson {
  key: string;
  nome: string;
  detail?: string;
  semInscricao?: boolean;
  /** Incluída agora e ainda não enviada: pode sair da lista. */
  removable?: boolean;
}

const MIN_NAME = 2;
const MAX_NAME = 150;

export function presentCount(
  people: readonly AttendancePerson[],
  present: Record<string, boolean>,
) {
  return people.filter((person) => present[person.key]).length;
}

/**
 * Chamada: uma caixa de marcar por pessoa, a contagem viva, "Marcar todos" e a inclusão de quem
 * veio sem inscrição, pelo nome.
 */
export function AttendanceList({
  people,
  present,
  onToggle,
  onMarkAll,
  onAddWalkIn,
  onRemove,
  disabled = false,
  emptyText = 'Nenhuma inscrição confirmada nesta atividade.',
}: {
  people: readonly AttendancePerson[];
  present: Record<string, boolean>;
  onToggle: (key: string, checked: boolean) => void;
  onMarkAll: () => void;
  onAddWalkIn: (nome: string) => void;
  onRemove?: (key: string) => void;
  disabled?: boolean;
  emptyText?: string;
}) {
  const id = useId();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const count = presentCount(people, present);
  const allMarked = people.length > 0 && count === people.length;

  function add() {
    const nome = name.trim().replace(/\s+/g, ' ');
    if (nome.length < MIN_NAME) return setError('Escreva o nome de quem veio.');
    if (nome.length > MAX_NAME) return setError(`Use no máximo ${MAX_NAME} caracteres.`);
    if (
      people.some(
        (person) => person.nome.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'),
      )
    ) {
      return setError('Esta pessoa já está na lista.');
    }
    setError(null);
    setName('');
    onAddWalkIn(nome);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-sm font-medium tabular-nums">
          {count} de {people.length} presentes
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={onMarkAll}
          disabled={disabled || allMarked}
          // Com todos marcados o botão apaga; desabilitado de verdade, tiraria o foco do teclado.
          focusableWhenDisabled
          className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
        >
          Marcar todos
        </Button>
      </div>
      {people.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        <ul aria-label="Pessoas da chamada" className="divide-y rounded-lg border">
          {people.map((person) => (
            <li key={person.key} className="flex items-center gap-2 pr-2">
              <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3 px-3 py-2">
                <input
                  type="checkbox"
                  checked={Boolean(present[person.key])}
                  disabled={disabled}
                  onChange={(event) => onToggle(person.key, event.target.checked)}
                  className="size-5 shrink-0 accent-primary"
                />
                <span className="flex min-w-0 flex-col">
                  <span className="flex flex-wrap items-center gap-2">
                    {person.nome}
                    {person.semInscricao && <Badge variant="outline">sem inscrição</Badge>}
                  </span>
                  {person.detail && (
                    <span className="text-sm text-muted-foreground">{person.detail}</span>
                  )}
                </span>
              </label>
              {person.removable && onRemove && (
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`Tirar ${person.nome} da chamada`}
                  onClick={() => onRemove(person.key)}
                  disabled={disabled}
                >
                  Tirar
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {/* Fica dentro do formulário da chamada: Enter inclui a pessoa em vez de salvar. */}
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-avulso`} className="text-sm font-medium">
          Quem veio sem inscrição
        </label>
        <div className="flex gap-2">
          <Input
            id={`${id}-avulso`}
            value={name}
            maxLength={MAX_NAME}
            autoComplete="off"
            placeholder="Nome da pessoa"
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-avulso-erro` : undefined}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              add();
            }}
          />
          <Button type="button" variant="outline" disabled={disabled} onClick={add}>
            Incluir
          </Button>
        </div>
        {error && (
          <p id={`${id}-avulso-erro`} className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
