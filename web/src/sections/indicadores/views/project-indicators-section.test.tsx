import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { clearLocalSession, signIn } from '@/auth/session';
import { Toaster } from '@/components/ui/toast';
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
      titulo: 'Ensaio aberto',
      data: '2026-11-25',
      modalidade: 'Evento',
      chamadaFeita: false,
      presentes: 0,
      confirmadas: 8,
      avulsos: 0,
    },
  ],
  participacaoPorModalidade: [
    { modalidadeId: 'm1', nome: 'Oficina', atividades: 3, pessoas: 25 },
    { modalidadeId: 'm2', nome: 'Evento', atividades: 1, pessoas: 1 },
  ],
  metasPorSituacao: { rascunho: 1, PENDENTE: 2, EM_ANDAMENTO: 3, CONCLUIDA: 4 },
  comprovacoesPorMeta: [
    { metaId: 'g1', numero: '1.2', objetivo: 'Formar jovens', comprovacoes: 1 },
  ],
  inscricoesAbertas: 2,
};

const CHOICE: IndicatorChoice = {
  indicadores: ['PARTICIPACAO_POR_MODALIDADE', 'METAS_POR_SITUACAO'],
  disponiveis: [
    'PARTICIPACAO_POR_ATIVIDADE',
    'PARTICIPACAO_POR_MODALIDADE',
    'METAS_POR_SITUACAO',
    'COMPROVACOES_POR_META',
    'INSCRICOES_ABERTAS',
  ],
  padrao: true,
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

function renderSection() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Toaster>
        <ProjectIndicatorsSection projectId={PROJECT_ID} />
      </Toaster>
    </QueryClientProvider>,
  );
}

const DATA = `GET /projects/${PROJECT_ID}/indicators`;

describe('indicadores do projeto', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('mostra os indicadores escolhidos, com o valor em texto', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [DATA]: () => ({ status: 200, body: INDICATORS }),
      'GET /users/me/indicators': () => ({ status: 200, body: CHOICE }),
    });
    renderSection();

    const modalidade = await screen.findByRole('region', { name: 'Participação por modalidade' });
    expect(within(modalidade).getByText('25 pessoas · 3 atividades')).toBeInTheDocument();
    expect(within(modalidade).getByText('1 pessoa · 1 atividade')).toBeInTheDocument();
    const etapas = screen.getByRole('region', { name: 'Etapas por situação' });
    expect(
      within(etapas)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Concluída4', 'Em andamento3', 'Pendente2', 'Rascunho1']);
    expect(
      screen.queryByRole('region', { name: 'Presença por atividade' }),
    ).not.toBeInTheDocument();
  });

  it('a pessoa escolhe os indicadores e a escolha e gravada', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      [DATA]: () => ({ status: 200, body: INDICATORS }),
      'GET /users/me/indicators': () => ({ status: 200, body: CHOICE }),
      'PUT /users/me/indicators': (body) => ({
        status: 200,
        body: { ...CHOICE, ...(body as object), padrao: false },
      }),
    });
    renderSection();

    fireEvent.click(await screen.findByRole('button', { name: 'Escolher indicadores' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Presença por atividade' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Etapas por situação' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar escolha' }));

    await waitFor(() =>
      expect(calls.find((call) => call.key === 'PUT /users/me/indicators')?.body).toEqual({
        indicadores: ['PARTICIPACAO_POR_ATIVIDADE', 'PARTICIPACAO_POR_MODALIDADE'],
      }),
    );
    const presenca = await screen.findByRole('region', { name: 'Presença por atividade' });
    expect(within(presenca).getByText('10 de 12 presentes')).toBeInTheDocument();
    expect(within(presenca).getByText('Sem chamada · 8 confirmadas')).toBeInTheDocument();
    expect(within(presenca).getByText('20/11 Oficina de percussão')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Etapas por situação' })).not.toBeInTheDocument();
  });

  it('a recusa da escolha aparece em texto fixo, sem a mensagem da API', async () => {
    const answers = [
      { status: 400, body: { code: 'INDICATOR_NOT_AVAILABLE', message: 'Mensagem crua da API' } },
      { status: 400, body: { code: 'VALIDATION_ERROR', message: 'Outra mensagem crua' } },
    ];
    await signedInAs('PRESIDENCIA_GESTAO', {
      [DATA]: () => ({ status: 200, body: INDICATORS }),
      'GET /users/me/indicators': () => ({ status: 200, body: CHOICE }),
      'PUT /users/me/indicators': () => answers.shift() ?? { status: 500 },
    });
    renderSection();

    fireEvent.click(await screen.findByRole('button', { name: 'Escolher indicadores' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar escolha' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Um dos indicadores escolhidos não está disponível para o seu perfil. Recarregue a página.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Salvar escolha' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Não foi possível salvar a escolha. Tente de novo.',
      ),
    );
    expect(screen.queryByText(/Mensagem crua|Outra mensagem/)).not.toBeInTheDocument();
  });

  it('sem nenhum marcado, nao grava', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      [DATA]: () => ({ status: 200, body: INDICATORS }),
      'GET /users/me/indicators': () => ({
        status: 200,
        body: { ...CHOICE, indicadores: ['INSCRICOES_ABERTAS'] },
      }),
    });
    renderSection();

    expect(
      await screen.findByText('atividades com inscrição aberta', { exact: false }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Escolher indicadores' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Inscrições abertas' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar escolha' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Escolha pelo menos um indicador.');
    expect(calls.some((call) => call.key === 'PUT /users/me/indicators')).toBe(false);
  });

  it('ao cancelar a escolha, o foco volta ao botao que abriu a lista', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [DATA]: () => ({ status: 200, body: INDICATORS }),
      'GET /users/me/indicators': () => ({ status: 200, body: CHOICE }),
    });
    renderSection();

    const open = await screen.findByRole('button', { name: 'Escolher indicadores' });
    fireEvent.click(open);
    const cancel = screen.getByRole('button', { name: 'Cancelar' });
    cancel.focus();
    fireEvent.click(cancel);

    expect(screen.queryByRole('button', { name: 'Salvar escolha' })).not.toBeInTheDocument();
    expect(open).toHaveFocus();
  });
});
