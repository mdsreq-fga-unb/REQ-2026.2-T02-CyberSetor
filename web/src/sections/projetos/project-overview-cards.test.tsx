import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Activity } from '@/types/atividades';
import type { Goal } from '@/types/metas';
import type { Instrument } from '@/types/instrumentos';
import type { Perfil } from '@/auth/types';
import { Steps } from '@/components/steps';
import { ProjectOverview, firstSteps } from './project-overview';
import type { ProjectOverviewData } from './overview-queries';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const PROJECT_ID = '00000000-0000-4000-8000-000000000301';
const INSTRUMENT_ID = '00000000-0000-4000-8000-000000000101';
const INSTRUMENT = { id: INSTRUMENT_ID, ativo: true } as unknown as Instrument;
const PROJECT = {
  id: PROJECT_ID,
  versao: 1,
  instrumentoId: INSTRUMENT_ID,
  codigo: 'P01',
  titulo: 'Oficinas',
  coordenador: { id: 'c', nome: 'Ana', ativo: true },
  inicio: '2026-01-05',
  fim: '2026-07-20',
};

const GOAL = {
  id: 'meta',
  requisitos: [],
  setor: null,
  alertaPrazo: null,
  rascunho: false,
} as unknown as Goal;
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
      numero: '2',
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

async function withOverview(status: number, body?: unknown, perfil = 'PRESIDENCIA_GESTAO') {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/auth/login')) {
        return json(200, {
          accessToken: 't',
          perfil,
          deveTrocarSenha: false,
        });
      }
      if (url.endsWith(`/projects/${PROJECT_ID}`)) return json(200, PROJECT);
      if (url.endsWith(`/instruments/${INSTRUMENT_ID}/requirements`)) return json(200, []);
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
  instrument = INSTRUMENT,
}: {
  instrument?: Instrument;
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
        instrument={instrument}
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

  it('rotula a etapa e a meta pelo numero que a API manda', async () => {
    await withOverview(200, {
      ...OVERVIEW,
      comprovacoesFaltando: [
        { ...OVERVIEW.comprovacoesFaltando[0], numero: '1.2', metaOrdem: 2 },
        { ...OVERVIEW.comprovacoesFaltando[0], metaId: 'outra', numero: '3', metaOrdem: 1 },
      ],
    });
    renderOverview();

    const missing = (
      await screen.findByRole('heading', { name: /Comprovações que faltam/ })
    ).closest('[data-slot="card"]') as HTMLElement;
    expect(missing).toHaveTextContent('Etapa 1.2 · Divulgar as apresentações');
    expect(within(missing).getByRole('button', { name: 'Abrir a etapa 1.2' })).toBeInTheDocument();
    expect(missing).toHaveTextContent('Meta 3 · Divulgar as apresentações');
    expect(missing).not.toHaveTextContent('Meta 1');
  });

  it('a visao geral que nao carrega avisa, sem esconder o erro', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Projeto não encontrado.' });
    renderOverview();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar as comprovações que faltam e as inscrições aguardando. Recarregue a página.',
    );
    expect(screen.getByRole('heading', { name: 'Metas por equipe' })).toBeInTheDocument();
  });

  it('listas vazias escondem os cartoes', async () => {
    await withOverview(200, { comprovacoesFaltando: [], inscricoesAguardando: [] });
    renderOverview();

    await vi.waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalledTimes(4));
    expect(
      screen.queryByRole('heading', { name: /Comprovações que faltam/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Inscrições aguardando/ }),
    ).not.toBeInTheDocument();
  });

  it('projeto sem metas mostra os primeiros passos com o proximo destacado', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    renderOverview({ goals: [], activities: [] });

    const steps = screen.getByRole('list', { name: 'Primeiros passos do projeto' });
    const items = within(steps).getAllByRole('listitem');
    expect(items).toHaveLength(6);
    expect(items[0]).toHaveTextContent('Dados do instrumento (feito)');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(within(items[1]).getByRole('button', { name: 'Começar' })).toBeInTheDocument();
  });

  it('a gestao abre Nova meta sobre a visao geral, sem trocar de aba nem de endereco', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    const { onOpenTab } = renderOverview({ goals: [], activities: [] });

    fireEvent.click(await screen.findByRole('button', { name: 'Começar' }));

    expect(await screen.findByRole('dialog', { name: 'Nova meta' })).toBeInTheDocument();
    expect(
      screen.getByRole('list', { name: 'Primeiros passos do projeto', hidden: true }),
    ).toBeInTheDocument();
    expect(onOpenTab).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('Completar abre Editar meta da primeira meta pendente', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    renderOverview({ goals: [{ ...GOAL, ordem: 1, rascunho: true }], activities: [] });

    const [meios] = await screen.findAllByRole('button', { name: 'Completar' });
    fireEvent.click(meios);

    expect(await screen.findByRole('dialog', { name: 'Editar meta 1' })).toBeInTheDocument();
  });

  it('Completar abre Editar etapa quando a primeira folha pendente e uma etapa', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    const team = { id: 's', nome: 'Música', ativo: true };
    renderOverview({
      goals: [
        { ...GOAL, id: 'pai', ordem: 1, numero: '1', metaPaiId: null, setor: null },
        {
          ...GOAL,
          id: 'etapa',
          ordem: 1,
          numero: '1.1',
          metaPaiId: 'pai',
          rascunho: true,
          setor: team,
        },
      ],
      activities: [],
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Completar' }));

    expect(await screen.findByRole('dialog', { name: 'Editar etapa 1.1' })).toBeInTheDocument();
  });

  it('a meta mae sem equipe nao segura o passo quando todas as etapas estao completas', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    const team = { id: 's', nome: 'Música', ativo: true };
    renderOverview({
      goals: [
        { ...GOAL, id: 'pai', ordem: 1, numero: '1', metaPaiId: null, setor: null },
        { ...GOAL, id: 'etapa', ordem: 1, numero: '1.1', metaPaiId: 'pai', setor: team },
      ],
      activities: [],
    });

    const items = within(
      screen.getByRole('list', { name: 'Primeiros passos do projeto' }),
    ).getAllByRole('listitem');
    expect(items[2]).toHaveTextContent('Informar meios de aferição e período de cada meta (feito)');
    expect(items[3]).toHaveTextContent('Definir a equipe de cada meta (feito)');
    expect(items[4]).toHaveAttribute('aria-current', 'step');
    expect(screen.queryByRole('button', { name: 'Completar' })).not.toBeInTheDocument();
  });

  it('meta sem equipe, com meios e período, não fica em rascunho: o passo de meios está feito', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    renderOverview({
      goals: [{ ...GOAL, ordem: 1, numero: '1', rascunho: false, setor: null }],
      activities: [],
    });

    const items = within(
      screen.getByRole('list', { name: 'Primeiros passos do projeto' }),
    ).getAllByRole('listitem');
    expect(items[2]).toHaveTextContent('Informar meios de aferição e período de cada meta (feito)');
    expect(items[3]).toHaveTextContent('Definir a equipe de cada meta');
    expect(within(items[3]).getByRole('button', { name: 'Completar' })).toBeInTheDocument();
  });

  it('o Nucleo e o Adm.-fin. veem quem completa as metas, e a gestao ve o botao no mesmo passo', async () => {
    for (const perfil of ['NUCLEO_PEDAGOGICO', 'ADMINISTRATIVO_FINANCEIRO']) {
      await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' }, perfil);
      renderOverview({ goals: [], activities: [] });

      expect(await screen.findByText('a gestão completa')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Começar' })).not.toBeInTheDocument();
      cleanup();
      clearLocalSession();
    }
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    renderOverview({ goals: [], activities: [] });
    expect(await screen.findByRole('button', { name: 'Começar' })).toBeInTheDocument();
    expect(screen.queryByText('a gestão completa')).not.toBeInTheDocument();
  });

  it('o Nucleo cadastra atividade e o Adm.-fin. ve quem cadastra', async () => {
    const team = { id: 's', nome: 'Música', ativo: true };
    const done = [{ ...GOAL, setor: team }];

    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' }, 'NUCLEO_PEDAGOGICO');
    renderOverview({ goals: done, activities: [] });
    fireEvent.click(await screen.findByRole('button', { name: 'Começar' }));
    expect(await screen.findByRole('dialog', { name: 'Cadastrar atividade' })).toBeInTheDocument();
    cleanup();
    clearLocalSession();

    await withOverview(
      404,
      { code: 'NOT_FOUND', message: 'Cannot GET' },
      'ADMINISTRATIVO_FINANCEIRO',
    );
    renderOverview({ goals: done, activities: [] });
    expect(await screen.findByText('a gestão ou o Núcleo cadastra')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Começar' })).not.toBeInTheDocument();
  });

  it('a gestao com o projeto inativo nao ve botao nem texto', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    renderOverview({ goals: [], activities: [] });
    expect(await screen.findByRole('button', { name: 'Começar' })).toBeInTheDocument();
    cleanup();

    renderOverview({
      goals: [],
      activities: [],
      instrument: { ...INSTRUMENT, ativo: false },
    });
    const items = within(
      screen.getByRole('list', { name: 'Primeiros passos do projeto' }),
    ).getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(within(items[1]).queryByRole('button')).not.toBeInTheDocument();
    expect(items[1]).not.toHaveTextContent('a gestão');
  });

  it('Abrir leva a Configurar inscricao da primeira atividade', () => {
    const team = { id: 's', nome: 'Música', ativo: true };
    const context = (perfil: Perfil) => ({
      perfil,
      active: true,
      instrumentId: INSTRUMENT_ID,
      projectId: PROJECT_ID,
      onNewGoal: vi.fn(),
      onEditGoal: vi.fn(),
      onNewActivity: vi.fn(),
    });
    const activities = [
      { ...ACTIVITY, id: 'sem-1' },
      { ...ACTIVITY, id: 'sem-2' },
    ];
    const goals = [{ ...GOAL, setor: team }];

    render(
      <Steps label="Passos" steps={firstSteps(goals, activities, context('NUCLEO_PEDAGOGICO'))} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(push).toHaveBeenCalledWith(
      `/instrumentos/${INSTRUMENT_ID}/projetos/${PROJECT_ID}/atividades/sem-1/inscricao`,
    );
    cleanup();

    render(
      <Steps
        label="Passos"
        steps={firstSteps(goals, activities, context('ADMINISTRATIVO_FINANCEIRO'))}
      />,
    );
    expect(screen.getByText('a gestão ou o Núcleo abre')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir' })).not.toBeInTheDocument();
  });

  it('com metas e atividades, o cartao fica enquanto nenhuma atividade tem inscricao e some na primeira', async () => {
    await withOverview(404, { code: 'NOT_FOUND', message: 'Cannot GET' });
    const team = { id: 's', nome: 'Música', ativo: true };
    const goals = [{ ...GOAL, setor: team }];
    renderOverview({ goals, activities: [ACTIVITY] });

    const items = within(
      screen.getByRole('list', { name: 'Primeiros passos do projeto' }),
    ).getAllByRole('listitem');
    expect(items[5]).toHaveAttribute('aria-current', 'step');
    expect(items[5]).toHaveTextContent('Abrir as inscrições');
    fireEvent.click(within(items[5]).getByRole('button', { name: 'Abrir' }));
    expect(push).toHaveBeenCalledWith(
      `/instrumentos/${INSTRUMENT_ID}/projetos/${PROJECT_ID}/atividades/atividade/inscricao`,
    );
    cleanup();

    renderOverview({
      goals,
      activities: [{ ...ACTIVITY, inscricao: { id: 'i' } } as unknown as Activity],
    });
    await screen.findByRole('heading', { name: 'Metas por equipe' });
    expect(screen.queryByRole('heading', { name: 'Primeiros passos' })).not.toBeInTheDocument();
  });
});
