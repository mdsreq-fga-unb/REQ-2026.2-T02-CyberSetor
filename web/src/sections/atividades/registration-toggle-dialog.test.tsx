import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Activity } from '@/types/atividades';
import { RegistrationToggleDialog } from './registration-toggle-dialog';

const ACTIVITY = {
  id: '00000000-0000-4000-8000-000000000061',
  titulo: 'Oficina de serigrafia',
  data: '2099-12-10',
  inscricao: { aberta: true, vagas: 30, inscritos: 12 },
} as Activity;

const REGISTRATION = { atividadeId: ACTIVITY.id, versao: 3, aberta: true, vagas: 30 };

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

describe('RegistrationToggleDialog', () => {
  beforeEach(async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit = {}) => {
        if (url.endsWith('/auth/login')) {
          return json(200, {
            accessToken: 't',
            perfil: 'NUCLEO_PEDAGOGICO',
            deveTrocarSenha: false,
          });
        }
        if (init.method === 'PATCH') {
          return json(409, { code: 'INSTRUMENT_INACTIVE', message: 'detalhe da API' });
        }
        return json(200, REGISTRATION);
      }),
    );
    await signIn('nucleo@instituto.org.br', 'senha-de-teste-longa');
  });

  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('recusa ao encerrar aparece em texto fixo, sem a mensagem da API', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <RegistrationToggleDialog
          activity={ACTIVITY}
          onClose={() => undefined}
          onDone={() => undefined}
        />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Encerrar inscrições' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O projeto está inativo e não altera inscrições.',
    );
    expect(screen.queryByText('detalhe da API')).not.toBeInTheDocument();
  });
});
