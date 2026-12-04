import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

const DOCUMENT: Visibility['itens'][number] = {
  item: 'DOCUMENTO_COMPLETO',
  rotulo: 'CPF e CNPJ: mostrar o número completo',
  permitido: {
    PRESIDENCIA_GESTAO: true,
    NUCLEO_PEDAGOGICO: false,
    ADMINISTRATIVO_FINANCEIRO: false,
    CAPTACAO: false,
  },
};

const WITH_DOCUMENT: Visibility = { ...TABLE, itens: [...TABLE.itens, DOCUMENT] };

function rowOf(label: string): HTMLElement {
  return screen.getByText(label).closest('li') as HTMLElement;
}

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
      await screen.findByText('Adm.-financeiro passa a ver os nomes na chamada'),
    ).toBeInTheDocument();
  });

  it('diz que os nomes ja valem na chamada e que os outros itens valem numa proxima versao', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /visibility': () => ({ status: 200, body: WITH_DOCUMENT }),
    });
    renderView();

    await screen.findByRole('switch', { name: 'CPF e CNPJ: mostrar o número completo: Gestão' });
    const names = rowOf('Inscritos e presença: nomes das pessoas');
    const document = rowOf('CPF e CNPJ: mostrar o número completo');
    expect(within(names).getByText(/Já vale na chamada/)).toBeInTheDocument();
    expect(within(names).getByText(/para a Captação, numa próxima versão/)).toBeInTheDocument();
    expect(within(names).queryByText('Passa a valer numa próxima versão.')).not.toBeInTheDocument();
    expect(within(document).getByText('Passa a valer numa próxima versão.')).toBeInTheDocument();
    expect(within(document).queryByText(/Já vale/)).not.toBeInTheDocument();
    expect(
      screen.getByText(/os outros itens passam a valer numa próxima versão/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/na hora/)).not.toBeInTheDocument();
  });

  it('a mudanca em item que ainda nao vale nao promete que o perfil passa a ver', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /visibility': () => ({ status: 200, body: WITH_DOCUMENT }),
      'PUT /visibility': () => ({
        status: 200,
        body: {
          ...WITH_DOCUMENT,
          itens: [
            TABLE.itens[0],
            { ...DOCUMENT, permitido: { ...DOCUMENT.permitido, ADMINISTRATIVO_FINANCEIRO: true } },
          ],
        },
      }),
    });
    renderView();

    const chave = await screen.findByRole('switch', {
      name: 'CPF e CNPJ: mostrar o número completo: Adm.-financeiro',
    });
    fireEvent.click(chave);

    await waitFor(() => expect(chave).toBeChecked());
    expect(
      await screen.findByText('Mudança salva: CPF e CNPJ: mostrar o número completo'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Passa a valer numa próxima versão.')).toHaveLength(2);
    expect(screen.queryByText(/passa a ver/)).not.toBeInTheDocument();
  });

  it('os nomes para a Captacao nao prometem efeito, porque ela nao abre a chamada', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /visibility': () => ({ status: 200, body: TABLE }),
      'PUT /visibility': () => ({
        status: 200,
        body: {
          ...TABLE,
          itens: [
            {
              ...TABLE.itens[0],
              permitido: { ...TABLE.itens[0]!.permitido, CAPTACAO: true },
            },
          ],
        },
      }),
    });
    renderView();

    const chave = await screen.findByRole('switch', {
      name: 'Inscritos e presença: nomes das pessoas: Captação',
    });
    fireEvent.click(chave);

    await waitFor(() => expect(chave).toBeChecked());
    expect(
      await screen.findByText('Mudança salva: Inscritos e presença: nomes das pessoas'),
    ).toBeInTheDocument();
    expect(screen.getByText('Passa a valer numa próxima versão.')).toBeInTheDocument();
    expect(screen.queryByText(/passa a ver/)).not.toBeInTheDocument();
  });

  it('os nomes ficam ligados e travados para quem faz a chamada', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /visibility': () => ({ status: 200, body: WITH_DOCUMENT }),
      'PUT /visibility': () => ({ status: 200, body: WITH_DOCUMENT }),
    });
    renderView();

    const finance = await screen.findByRole('switch', {
      name: 'Inscritos e presença: nomes das pessoas: Adm.-financeiro',
    });
    for (const perfil of ['Gestão', 'Pedagógico']) {
      const locked = screen.getByRole('switch', {
        name: `Inscritos e presença: nomes das pessoas: ${perfil}`,
      });
      expect(locked).toBeChecked();
      expect(locked).toHaveAttribute('aria-disabled', 'true');
      expect(locked).toHaveAccessibleDescription(/fazem a chamada e precisam ver os nomes/);
      fireEvent.click(locked);
    }
    expect(calls.some((call) => call.key === 'PUT /visibility')).toBe(false);

    expect(finance).not.toHaveAttribute('aria-disabled');
    expect(
      screen.getByRole('switch', { name: 'CPF e CNPJ: mostrar o número completo: Gestão' }),
    ).not.toHaveAttribute('aria-disabled');
    fireEvent.click(finance);
    await waitFor(() =>
      expect(calls.find((call) => call.key === 'PUT /visibility')?.body).toEqual({
        alteracoes: [
          { item: 'NOMES_PESSOAS', perfil: 'ADMINISTRATIVO_FINANCEIRO', permitido: true },
        ],
      }),
    );
  });

  it('nomes gravados desligados para o Pedagogico aparecem assim e so religam', async () => {
    const off: Visibility = {
      ...TABLE,
      itens: [
        {
          ...TABLE.itens[0]!,
          permitido: { ...TABLE.itens[0]!.permitido, NUCLEO_PEDAGOGICO: false },
        },
      ],
    };
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /visibility': () => ({ status: 200, body: off }),
      'PUT /visibility': () => ({ status: 200, body: TABLE }),
    });
    renderView();

    const chave = await screen.findByRole('switch', {
      name: 'Inscritos e presença: nomes das pessoas: Pedagógico',
    });
    expect(chave).not.toBeChecked();
    expect(chave).not.toHaveAttribute('aria-disabled');
    fireEvent.click(chave);

    await waitFor(() => expect(chave).toBeChecked());
    expect(chave).toHaveAttribute('aria-disabled', 'true');
    expect(calls.find((call) => call.key === 'PUT /visibility')?.body).toEqual({
      alteracoes: [{ item: 'NOMES_PESSOAS', perfil: 'NUCLEO_PEDAGOGICO', permitido: true }],
    });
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
