'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { getSession, subscribeSession } from '@/auth/session';
import type { Session } from '@/auth/types';
import { Toaster, toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';

/** Conta dona da sessão, pelo `sub` do token; sem ele, o perfil. */
function accountOf(session: Session | null): string | null {
  if (!session) return null;
  try {
    const payload = session.accessToken.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    const sub: unknown = payload && JSON.parse(atob(payload)).sub;
    if (typeof sub === 'string') return sub;
  } catch {
    // Token sem conta legível: vale o perfil.
  }
  return session.perfil;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (failures, error) =>
              failures < 1 && !(error instanceof ApiError && error.status < 500),
          },
        },
      }),
  );
  // Ao sair, perder a sessão ou renovar com outra conta (trocada em outra aba), nada do que a
  // conta leu fica para a próxima na mesma aba.
  useEffect(() => {
    let account = accountOf(getSession());
    return subscribeSession(() => {
      const next = accountOf(getSession());
      if (next === null || (account !== null && next !== account)) {
        queryClient.clear();
        toast.close();
      }
      account = next;
    });
  }, [queryClient]);
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster>{children}</Toaster>
    </QueryClientProvider>
  );
}
