import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { ReportPreview, ReportPreviewGoal } from '@/types/relatorios';
import { ProjectReportWizard } from './project-report-wizard';

const PROJECT_ID = '00000000-0000-4000-8000-000000000010';

function goal(
  id: string,
  ordem: number,
  objetivo: string,
  valor: number | null,
  rascunho = false,
): ReportPreviewGoal {
  const alcance =
    valor === null
      ? null
      : valor >= 40
        ? 'CUMPRIDA'
        : valor > 0
          ? 'PARCIALMENTE_CUMPRIDA'
          : 'NAO_CUMPRIDA';
  return {
    id,
    ordem,
    numero: String(ordem),
    etapas: 0,
    origem: 'PROJETO',
    objetivo,
    descricao: objetivo,
    indicador: null,
    modalidadeAfericao: 'QUANTITATIVA',
    parametroPlanejado: '40',
    unidade: 'jovens',
    periodoInicio: '2026-02-01',
    periodoFim: '2026-10-31',
    situacao: 'EM_ANDAMENTO',
    rascunho,
    resultado:
      alcance === null
        ? null
        : {
            id: `resultado-${id}`,
            dataReferencia: '2026-10-20',
            descricao: 'Lista de presença',
            valorAlcancado: valor,
            parametroPlanejado: 40,
            percentual: Math.round(((valor ?? 0) / 40) * 100),
            alcance,
            registradoPor: { id: 'u1', nome: 'Maria Clara' },
            registradoEm: '2026-10-21T12:00:00.000Z',
          },
    percentual: valor === null ? null : Math.round((valor / 40) * 100),
    status: alcance,
  } as ReportPreviewGoal;
}

const PREVIEW: ReportPreview = {
  projeto: {
    id: PROJECT_ID,
    codigo: 'PRJ-01',
    titulo: 'Escola Carnavalesca',
    instrumentoId: 'i1',
    inicio: '2026-02-01',
    fim: '2026-12-31',
  },
  periodo: { from: '2026-10-01', to: '2026-10-31' },
  metas: [
    goal('m1', 1, 'Formar 40 jovens em percussão', 40),
    goal('m2', 2, 'Realizar 40 ensaios abertos ao público da comunidade', 22),
    goal('m3', 3, 'Apresentar o desfile final', null),
    goal('m4', 4, 'Gravar um disco', null, true),
  ],
};

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

describe.each([
  ['celular', 360, 900],
  ['desktop', 1280, 900],
])('relatorio em passos no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T15:00:00.000Z'));
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/auth/login')
          ? json({ accessToken: 't', perfil: 'PRESIDENCIA_GESTAO', deveTrocarSenha: false })
          : json(PREVIEW),
      ),
    );
    await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <main className="flex flex-col gap-6 p-4 md:p-6">
          <ProjectReportWizard
            projectId={PROJECT_ID}
            projectStart="2026-02-01"
            projectEnd="2026-12-31"
          />
        </main>
      </QueryClientProvider>,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('periodo com as escolhas prontas', async () => {
    await expect.element(page.getByText('Outubro de 2026')).toBeVisible();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`periodo-${device}`);
  });

  it('conferencia por meta', async () => {
    await page.getByRole('radio', { name: /Outubro de 2026/ }).click();
    await page.getByRole('button', { name: 'Conferir o período' }).click();

    await expect.element(page.getByText(/Meta 2 · Realizar 40 ensaios/)).toBeVisible();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`conferir-${device}`);
  });

  it('emissao com o que falta', async () => {
    await page.getByRole('radio', { name: /Outubro de 2026/ }).click();
    await page.getByRole('button', { name: 'Conferir o período' }).click();
    await expect.element(page.getByText(/Meta 2 · Realizar 40 ensaios/)).toBeVisible();
    await page
      .getByRole('button', { name: /Emitir/ })
      .first()
      .click();

    await expect.element(page.getByText('O que falta para emitir')).toBeVisible();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`emitir-${device}`);
  });
});
