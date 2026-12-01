import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Activity } from '@/types/atividades';
import type { Goal } from '@/types/metas';
import { ProjectOverview } from './project-overview';
import type { ProjectOverviewData } from './overview-queries';

const PROJECT_ID = '00000000-0000-4000-8000-000000000301';

const GOAL = { id: 'meta', setor: null, alertaPrazo: null, rascunho: false } as unknown as Goal;
const ACTIVITY = {
  id: 'atividade',
  titulo: 'Oficina',
  data: '2099-01-01',
  horaInicio: null,
  horaFim: null,
  cargaHorariaMinutos: null,
  local: 'Sede',
  metas: [],
  inscricao: null,
} as unknown as Activity;

const OVERVIEW: ProjectOverviewData = {
  comprovacoesFaltando: [
    {
      metaId: 'meta',
      metaOrdem: 2,
      metaObjetivo: 'Divulgar as apresentações',
      atividadeId: 'a1',
      atividadeTitulo: 'Ensaio aberto',
      atividadeData: '2026-11-20',
    },
  ],
  inscricoesAguardando: [
    {
      atividadeId: 'a2',
      atividadeTitulo: 'Oficina de percussão',
      atividadeData: '2026-12-05',
      aguardando: 3,
      vagas: 20,
      confirmadas: 18,
    },
  ],
};

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

async function withOverview(status: number, body?: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/auth/login')) {
        return json(200, {
          accessToken: 't',
          perfil: 'PRESIDENCIA_GESTAO',
          deveTrocarSenha: false,
        });
      }
      if (url.endsWith(`/projects/${PROJECT_ID}/overview`)) return json(status, body);
      return json(404, { code: 'NOT_FOUND', message: url });
    }),
  );
  await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
}

function renderOverview({
  goals = [GOAL],
  activities = [ACTIVITY],
  onOpenTab = vi.fn(),
  onOpenGoal = vi.fn(),
}: {
  goals?: Goal[];
  activities?: Activity[];
  onOpenTab?: (tab: 'metas' | 'atividades') => void;
  onOpenGoal?: (metaId: string) => void;
} = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ProjectOverview
        projectId={PROJECT_ID}
        goals={goals}
        activities={activities}
        onOpenTab={onOpenTab}
        onOpenGoal={onOpenGoal}
      />
    </QueryClientProvider>,
  );
  return { onOpenTab, onOpenGoal };
}

describe('visao geral: pendencias e primeiros passos', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('mostra as comprovacoes que faltam e as inscricoes aguardando, com atalho para a meta', async () => {
    await withOverview(200, OVERVIEW);
    const { onOpenGoal } = renderOverview();

    const missing = (
      await screen.findByRole('heading', { name: /Comprovações que faltam/ })
    ).closest('[data-slot="card"]') as HTMLElement;
    expect(missing).toHaveTextContent('Meta 2 · Divulgar as apresentações');
    expect(missing).toHaveTextContent('Ensaio aberto, 20/11/2026: nada chegou');
    fireEvent.click(within(missing).getByRole('button', { name: 'Abrir a meta 2' }));
    expect(onOpenGoal).toHaveBeenCalledWith('meta');

    const waiting = screen
      .getByRole('heading', { name: /Inscrições aguardando/ })
      .closest('[data-slot="card"]') as HTMLElement;
    expect(waiting).toHaveTextContent('Oficina de percussão');
    expect(waiting).toHaveTextContent('05/12/2026 · 3 aguardando · 18 confirmadas de 20 vagas');
  });

  it('sem a rota na API, os cartoes nao aparecem e nada acusa erro', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    renderOverview();

    await screen.findByRole('heading', { name: 'Metas por equipe' });
    await vi.waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2));
    expect(
      screen.queryByRole('heading', { name: /Comprovações que faltam/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Inscrições aguardando/ }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('listas vazias escondem os cartoes', async () => {
    await withOverview(200, { comprovacoesFaltando: [], inscricoesAguardando: [] });
    renderOverview();

    await vi.waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2));
    expect(
      screen.queryByRole('heading', { name: /Comprovações que faltam/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Inscrições aguardando/ }),
    ).not.toBeInTheDocument();
  });

  it('projeto sem metas mostra os primeiros passos com o proximo destacado', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    const { onOpenTab } = renderOverview({ goals: [], activities: [] });

    const steps = screen.getByRole('list', { name: 'Primeiros passos do projeto' });
    const items = within(steps).getAllByRole('listitem');
    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent('Dados do instrumento (feito)');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    fireEvent.click(within(items[1]).getByRole('button', { name: 'Começar' }));
    expect(onOpenTab).toHaveBeenCalledWith('metas');
  });

  it('com metas completas e sem atividades, o proximo passo e cadastrar atividades', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    renderOverview({
      goals: [{ ...GOAL, setor: { id: 's', nome: 'Música', ativo: true } }],
      activities: [],
    });

    const items = within(
      screen.getByRole('list', { name: 'Primeiros passos do projeto' }),
    ).getAllByRole('listitem');
    expect(items[3]).toHaveAttribute('aria-current', 'step');
    expect(items[3]).toHaveTextContent('Cadastrar as atividades de cada meta');
  });

  it('projeto com metas e atividades nao mostra os primeiros passos', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    renderOverview();

    await screen.findByRole('heading', { name: 'Metas por equipe' });
    expect(screen.queryByRole('heading', { name: 'Primeiros passos' })).not.toBeInTheDocument();
  });
});
