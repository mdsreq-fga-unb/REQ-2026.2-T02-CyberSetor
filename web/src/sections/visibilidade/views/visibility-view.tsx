'use client';

import { useState } from 'react';
import { useSession } from '@/auth/hooks/use-session';
import type { Perfil } from '@/auth/types';
import { ListError } from '@/components/list/list-states';
import { PageHeader } from '@/components/page-header';
import { PermissionChips } from '@/components/permission-chips';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import { useUpdateVisibility, useVisibility } from '@/queries/visibilidade';
import type { ItemVisibilidade } from '@/types/visibilidade';

/** Nome curto do perfil na tabela; o nome completo fica no menu da conta. */
export const SHORT_PROFILE: Partial<Record<Perfil, string>> = {
  PRESIDENCIA_GESTAO: 'Gestão',
  NUCLEO_PEDAGOGICO: 'Pedagógico',
  ADMINISTRATIVO_FINANCEIRO: 'Adm.-financeiro',
  CAPTACAO: 'Captação',
};

/**
 * Nesta versão só a chamada lê a tabela, pelo item dos nomes, e só para quem abre a chamada; a
 * lista de inscritos não segue a tabela. Os outros itens e a Captação ainda não mudam nada.
 */
const IN_FORCE: ItemVisibilidade = 'NOMES_PESSOAS';
const CALL_READERS: readonly Perfil[] = [
  'PRESIDENCIA_GESTAO',
  'NUCLEO_PEDAGOGICO',
  'ADMINISTRATIVO_FINANCEIRO',
];
const IN_FORCE_NOTE =
  'Já vale na chamada; para a Captação, numa próxima versão. Gestão e Pedagógico fazem a chamada e precisam ver os nomes.';
const CALL_TAKERS: readonly Perfil[] = ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO'];
const LATER_NOTE = 'Passa a valer numa próxima versão.';

function failureOf(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) return 'Só a Gestão muda esta tabela.';
  if (error instanceof ApiError && error.code === 'PROFILE_NOT_CONFIGURABLE') {
    return 'Este perfil não entra na tabela. Recarregue a página.';
  }
  return 'Não foi possível salvar a mudança. Tente de novo.';
}

/** "O que cada perfil vê": a Gestão liga e desliga; a mudança vale para o perfil todo. */
export function VisibilityView() {
  const { session } = useSession();
  const table = useVisibility();
  const update = useUpdateVisibility();
  const [pending, setPending] = useState<string | null>(null);
  const editable = session?.perfil === 'PRESIDENCIA_GESTAO';

  async function toggle(item: string, perfil: string, permitido: boolean) {
    setPending(`${item}:${perfil}`);
    try {
      await update.mutateAsync([
        { item: item as ItemVisibilidade, perfil: perfil as Perfil, permitido },
      ]);
      const label = table.data?.itens.find((entry) => entry.item === item)?.rotulo ?? item;
      toast.add(
        item === IN_FORCE && CALL_READERS.includes(perfil as Perfil)
          ? {
              type: 'success',
              title: `${SHORT_PROFILE[perfil as Perfil] ?? perfil} ${permitido ? 'passa a ver' : 'deixa de ver'} os nomes na chamada`,
            }
          : { type: 'success', title: `Mudança salva: ${label}`, description: LATER_NOTE },
      );
    } catch (error) {
      toast.add({ type: 'error', title: failureOf(error) });
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <PageHeader
        title="O que cada perfil vê"
        description="Vale para todas as pessoas do perfil. Nesta versão, só os nomes das pessoas na chamada seguem a tabela; os outros itens passam a valer numa próxima versão. O que envolve dados pessoais, como nomes e imagens, é decisão do Instituto."
      />
      {table.isPending ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Carregando a tabela">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-16 w-full" />
          ))}
        </div>
      ) : table.isError ? (
        <div className="flex flex-col gap-3">
          <ListError message="Não foi possível carregar a tabela. Tente de novo." />
          <Button variant="outline" className="self-start" onClick={() => void table.refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : (
        <>
          <PermissionChips
            label="O que cada perfil vê"
            editable={editable}
            pending={pending}
            onToggle={(item, perfil, next) => void toggle(item, perfil, next)}
            columns={table.data.perfis.map((perfil) => ({
              id: perfil,
              label: SHORT_PROFILE[perfil] ?? perfil,
            }))}
            rows={table.data.itens.map((entry) => ({
              id: entry.item,
              label: entry.rotulo,
              note: entry.item === IN_FORCE ? IN_FORCE_NOTE : LATER_NOTE,
              lockedOn: entry.item === IN_FORCE ? CALL_TAKERS : undefined,
              values: entry.permitido,
            }))}
          />
          {!editable && (
            <p className="text-sm text-muted-foreground">Só a Gestão muda esta tabela.</p>
          )}
        </>
      )}
    </>
  );
}
