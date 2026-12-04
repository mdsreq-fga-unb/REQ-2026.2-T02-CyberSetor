import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { clearLocalSession, signIn } from '@/auth/session';
import { Toaster } from '@/components/ui/toast';
import type { Visibility } from '@/types/visibilidade';
import { VisibilityView } from './visibility-view';

const TABLE: Visibility = {
  perfis: ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO', 'ADMINISTRATIVO_FINANCEIRO', 'CAPTACAO'],
  itens: [
    {
      item: 'NOMES_PESSOAS',
      rotulo: 'Inscritos e presença: nomes das pessoas',
      permitido: {
        PRESIDENCIA_GESTAO: true,
        NUCLEO_PEDAGOGICO: true,
        ADMINISTRATIVO_FINANCEIRO: false,
        CAPTACAO: false,
      },
    },
  ],
};

type Route = (body: unknown) => { status: number; body?: unknown };

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

async function signedInAs(perfil: string, routes: Record<string, Route>) {
  const calls: { key: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const key = `${init.method ?? 'GET'} ${new URL(url).pathname.replace(/^\/v1/, '')}`;
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ key, body });
      if (key === 'POST /auth/login') {
        return json(200, { accessToken: 't', perfil, deveTrocarSenha: false });
      }
      const route = routes[key];
      if (!route) return json(404, { code: 'NOT_FOUND', message: key });
      const result = route(body);
      return json(result.status, result.body);
    }),
  );
  await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
  return calls;
}

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Toaster>
        <VisibilityView />
      </Toaster>
    </QueryClientProvider>,
  );
}

describe('o que cada perfil ve', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('a Gestao liga a chave e grava so a mudanca', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /visibility': () => ({ status: 200, body: TABLE }),
      'PUT /visibility': () => ({
        status: 200,
        body: {
          ...TABLE,
          itens: [
            {
              ...TABLE.itens[0],
              permitido: { ...TABLE.itens[0]!.permitido, ADMINISTRATIVO_FINANCEIRO: true },
            },
          ],
        },
      }),
    });
    renderView();

    const chave = await screen.findByRole('switch', {
      name: 'Inscritos e presença: nomes das pessoas: Adm.-financeiro',
    });
    expect(chave).not.toBeChecked();
    fireEvent.click(chave);

    await waitFor(() => expect(chave).toBeChecked());
    expect(calls.find((call) => call.key === 'PUT /visibility')?.body).toEqual({
      alteracoes: [{ item: 'NOMES_PESSOAS', perfil: 'ADMINISTRATIVO_FINANCEIRO', permitido: true }],
    });
    expect(
      await screen.findByText(
        'Adm.-financeiro passa a ver: Inscritos e presença: nomes das pessoas',
      ),
    ).toBeInTheDocument();
  });

  it('a recusa da mudanca avisa em texto fixo e a chave continua como estava', async () => {
    const answers = [
      { status: 400, body: { code: 'PROFILE_NOT_CONFIGURABLE', message: 'Mensagem crua da API' } },
      { status: 409, body: { code: 'CODIGO_NOVO', message: 'Outra mensagem crua' } },
    ];
    await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /visibility': () => ({ status: 200, body: TABLE }),
      'PUT /visibility': () => answers.shift() ?? { status: 500 },
    });
    renderView();

    const chave = await screen.findByRole('switch', {
      name: 'Inscritos e presença: nomes das pessoas: Adm.-financeiro',
    });
    fireEvent.click(chave);
    expect(
      await screen.findByText('Este perfil não entra na tabela. Recarregue a página.'),
    ).toBeInTheDocument();
    fireEvent.click(chave);
    expect(
      await screen.findByText('Não foi possível salvar a mudança. Tente de novo.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Mensagem crua|Outra mensagem/)).not.toBeInTheDocument();
    expect(chave).not.toBeChecked();
  });

  it('os demais perfis leem a tabela, sem chaves', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      'GET /visibility': () => ({ status: 200, body: TABLE }),
    });
    renderView();

    expect(await screen.findByText('Captação: não vê')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByText('Só a Gestão muda esta tabela.')).toBeInTheDocument();
  });

  it('erro de carga oferece tentar de novo', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /visibility': () => ({ status: 500, body: { code: 'X', message: 'x' } }),
    });
    renderView();

    expect(
      await screen.findByText('Não foi possível carregar a tabela. Tente de novo.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });
});
