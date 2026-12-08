import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { IndicatorChoice, ProjectIndicators } from '@/types/indicadores';
import { ProjectIndicatorsSection } from './project-indicators-section';

const PROJECT_ID = '00000000-0000-4000-8000-000000000010';

const INDICATORS: ProjectIndicators = {
  projetoId: PROJECT_ID,
  geradoEm: '2026-11-30T15:00:00.000Z',
  participacaoPorAtividade: [
    {
      atividadeId: 'a1',
      titulo: 'Oficina de percussão',
      data: '2026-11-20',
      modalidade: 'Oficina',
      chamadaFeita: true,
      presentes: 10,
      confirmadas: 12,
      avulsos: 0,
    },
    {
      atividadeId: 'a2',
      titulo: 'Ensaio aberto na praça',
      data: '2026-11-25',
      modalidade: 'Evento',
      chamadaFeita: false,
      presentes: 0,
      confirmadas: 8,
      avulsos: 0,
    },
  ],
  participacaoPorModalidade: [
    { modalidadeId: 'm1', nome: 'Oficina Formativa', atividades: 3, pessoas: 25 },
    { modalidadeId: 'm2', nome: 'Apresentação Pública', atividades: 1, pessoas: 40 },
  ],
  metasPorSituacao: { rascunho: 1, PENDENTE: 2, EM_ANDAMENTO: 3, CONCLUIDA: 4 },
  comprovacoesPorMeta: [
    { metaId: 'g1', numero: '1.1', objetivo: 'Formar jovens em percussão', comprovacoes: 6 },
    { metaId: 'g2', numero: '2', objetivo: 'Apresentação final', comprovacoes: 0 },
  ],
  inscricoesAbertas: 2,
};

const CHOICE: IndicatorChoice = {
  indicadores: [
    'PARTICIPACAO_POR_MODALIDADE',
    'METAS_POR_SITUACAO',
    'PARTICIPACAO_POR_ATIVIDADE',
    'COMPROVACOES_POR_META',
  ],
  disponiveis: [
    'PARTICIPACAO_POR_ATIVIDADE',
    'PARTICIPACAO_POR_MODALIDADE',
    'METAS_POR_SITUACAO',
    'COMPROVACOES_POR_META',
    'INSCRICOES_ABERTAS',
  ],
  padrao: false,
};

function routeOf(path: string): unknown {
  if (path.endsWith('/auth/login')) {
    return { accessToken: 't', perfil: 'PRESIDENCIA_GESTAO', deveTrocarSenha: false };
  }
  if (path.endsWith('/users/me/indicators')) return CHOICE;
  return INDICATORS;
}

describe.each([
  ['celular', 360, 1600],
  ['desktop', 1280, 900],
])('indicadores do projeto no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
  });

  afterEach(() => {
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('cartoes com barras e o valor em texto', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => new Response(JSON.stringify(routeOf(new URL(url).pathname)))),
    );
    await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <main className="flex flex-col gap-6 p-4 md:p-6">
          <ProjectIndicatorsSection projectId={PROJECT_ID} />
        </main>
      </QueryClientProvider>,
    );

    await expect.element(page.getByText('10 de 12 presentes')).toBeVisible();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`indicadores-${device}`);
  });
});
