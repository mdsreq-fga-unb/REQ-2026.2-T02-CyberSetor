import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Goal } from '@/types/metas';
import type { Instrument } from '@/types/instrumentos';
import { ProjectOverview } from './project-overview';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const PROJECT_ID = '00000000-0000-4000-8000-000000000301';
const INSTRUMENT = {
  id: '00000000-0000-4000-8000-000000000101',
  ativo: true,
  tipo: 'EDITAL',
  orgaoConcedente: 'Secretaria de Cultura',
  numeroInstrumento: null,
  numeroProcesso: 'DEMO-0002/2026',
  vigenciaInicio: '2026-03-01',
  vigenciaFim: '2027-02-28',
  valorGlobal: '180000.00',
} as unknown as Instrument;

const PENDING_GOAL = {
  id: 'meta',
  ordem: 1,
  numero: '1',
  setor: null,
  rascunho: true,
  alertaPrazo: null,
  requisitos: [],
} as unknown as Goal;

describe.each([
  ['celular', 360, 1100],
  ['desktop', 1280, 800],
])('visao geral do projeto no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
  });

  afterEach(() => {
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it.each([
    ['PRESIDENCIA_GESTAO', 'gestao'],
    ['ADMINISTRATIVO_FINANCEIRO', 'financeiro'],
  ])('primeiros passos para %s', async (perfil, name) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        new URL(url).pathname.endsWith('/auth/login')
          ? new Response(JSON.stringify({ accessToken: 't', perfil, deveTrocarSenha: false }))
          : new Response(JSON.stringify({ code: 'NOT_FOUND', message: url }), { status: 404 }),
      ),
    );
    await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <main className="flex flex-col gap-6 p-4 md:p-6">
          <ProjectOverview
            projectId={PROJECT_ID}
            instrument={INSTRUMENT}
            goals={[PENDING_GOAL]}
            activities={[]}
            onOpenTab={vi.fn()}
          />
        </main>
      </QueryClientProvider>,
    );

    await expect
      .element(page.getByText('Informar meios de aferição, período e equipe'))
      .toBeVisible();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`passos-${name}-${device}`);
  });
});
