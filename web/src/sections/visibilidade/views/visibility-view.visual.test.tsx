import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Visibility } from '@/types/visibilidade';
import { VisibilityView } from './visibility-view';

const PERFIS = [
  'PRESIDENCIA_GESTAO',
  'NUCLEO_PEDAGOGICO',
  'ADMINISTRATIVO_FINANCEIRO',
  'CAPTACAO',
] as const;

const ROWS: [Visibility['itens'][number]['item'], string, boolean[]][] = [
  ['PLANO_CRONOGRAMA', 'Plano de trabalho: cronograma', [true, true, true, false]],
  ['PLANO_EQUIPES', 'Plano de trabalho: equipes e responsáveis', [true, true, true, false]],
  ['PLANO_COMPROVACAO', 'Plano de trabalho: comprovação', [true, true, false, false]],
  ['COMPROVACOES_IMAGENS', 'Comprovações: abrir as imagens', [true, true, false, false]],
  ['NOMES_PESSOAS', 'Inscritos e presença: nomes das pessoas', [true, true, false, false]],
];

const TABLE: Visibility = {
  perfis: [...PERFIS],
  itens: ROWS.map(([item, rotulo, values]) => ({
    item,
    rotulo,
    permitido: Object.fromEntries(PERFIS.map((perfil, index) => [perfil, values[index]])),
  })),
};

describe.each([
  ['celular', 360, 1400],
  ['desktop', 1280, 900],
])('o que cada perfil ve no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
  });

  afterEach(() => {
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('a Gestao com as chaves por perfil', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        new URL(url).pathname.endsWith('/auth/login')
          ? new Response(
              JSON.stringify({
                accessToken: 't',
                perfil: 'PRESIDENCIA_GESTAO',
                deveTrocarSenha: false,
              }),
            )
          : new Response(JSON.stringify(TABLE)),
      ),
    );
    await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <main className="flex flex-col gap-6 p-4 md:p-6">
          <VisibilityView />
        </main>
      </QueryClientProvider>,
    );

    await expect.element(page.getByText('Plano de trabalho: cronograma')).toBeVisible();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`perfis-${device}`);
  });
});
