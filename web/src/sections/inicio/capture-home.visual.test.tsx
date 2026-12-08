import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Instrument } from '@/types/instrumentos';
import { INSTRUMENTS } from './views/home-fixtures';
import { HomeView } from './views/home-view';

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

const PROJECTS: Instrument[] = [
  ...INSTRUMENTS,
  {
    ...INSTRUMENTS[0],
    id: '00000000-0000-4000-8000-000000000104',
    nome: 'Batucada nas escolas',
    codigo: 'INS 070',
    situacao: 'APLICADO',
    situacaoDesde: '2026-11-02',
  },
  {
    ...INSTRUMENTS[0],
    id: '00000000-0000-4000-8000-000000000105',
    nome: 'Ateliê de adereços',
    codigo: 'INS 071',
    situacao: 'CONTA_ABERTA',
    situacaoDesde: '2026-10-28',
  },
];

const DASHBOARD = {
  usuario: { nome: 'Lívia Prado', perfil: 'CAPTACAO', setor: null },
  painel: null,
  contas: null,
};

describe.each([
  ['celular', 360, 1500],
  ['desktop', 1280, 900],
])('inicio da captacao no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 13, 9, 0));
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/auth/login')
          ? json({ accessToken: 't', perfil: 'CAPTACAO', deveTrocarSenha: false })
          : url.endsWith('/instruments')
            ? json(PROJECTS)
            : json(DASHBOARD),
      ),
    );
    await signIn('captacao@instituto.org.br', 'senha-de-teste-longa');
  });

  afterEach(() => {
    clearLocalSession();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('em captacao, aguardando recurso e projetos por situacao', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const screen = await render(
      <QueryClientProvider client={client}>
        <div data-testid="frame" className="flex flex-col gap-6 bg-background p-4 text-foreground">
          <HomeView />
        </div>
      </QueryClientProvider>,
    );

    await expect.element(screen.getByText('Batucada nas escolas')).toBeVisible();
    await expect
      .element(screen.getByTestId('frame'))
      .toMatchScreenshot(`inicio-captacao-${device}`);
  });
});
