import type { ReactNode } from 'react';
import { AuthGuard } from '@/auth/guards/auth-guard';

export default function PrintGroupLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-6 print:max-w-none print:p-0">
        {children}
      </main>
    </AuthGuard>
  );
}
