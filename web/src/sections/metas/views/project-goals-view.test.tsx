import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { clearLocalSession, signIn } from '@/auth/session';
import { Toaster } from '@/components/ui/toast';
import type { Instrument } from '@/types/instrumentos';
import type { Goal } from '@/types/metas';
import type { Project } from '@/types/projetos';
import type { Requirement } from '@/types/requisitos';
import { BreadcrumbsProvider, HeaderBreadcrumbs } from '@/layouts/dashboard/breadcrumbs';
import { ProjectGoalsView } from './project-goals-view';

vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  usePathname: () => '/instrumentos/x/projetos/y',
}));

const INSTRUMENT: Instrument = {
  id: '00000000-0000-4000-8000-000000000101',
  versao: 1,
  tipo: 'PARCERIA',
  orgaoConcedente: 'Ministério do Desenvolvimento e Assistência Social',
  numeroProcesso: '71000.057425/2025-03',
  valorGlobal: '300000.00',
  dataCelebracao: '2025-11-07',
  vigenciaInicio: '2025-12-31',
  vigenciaFim: '2026-07-26',
  ativo: true,
  documentoFormalEm: null,
  nome: null,
  codigo: null,
  numeroInstrumento: null,
  situacao: 'EM_EXECUCAO',
  situacaoObservacao: null,
  situacaoPrevisao: null,
  situacaoDesde: '2026-11-10T15:00:00.000Z',
};

const PROJECT: Project = {
  id: '00000000-0000-4000-8000-000000000301',
  versao: 1,
  instrumentoId: INSTRUMENT.id,
  codigo: 'P01',
  titulo: 'Oficinas de dança no Setor Comercial Sul',
  coordenador: { id: '00000000-0000-4000-8000-000000000201', nome: 'Ana Pedagógica', ativo: true },
  inicio: '2026-01-05',
  fim: '2026-07-20',
};

const FREQUENCIA: Requirement = {
  id: '00000000-0000-4000-8000-000000000701',
  versao: 1,
  instrumentoId: INSTRUMENT.id,
  descricao: 'Frequência mínima de 70% dos participantes',
  referencia: 'TR, item 24.1',
};

const CERTIFICADO: Requirement = {
  id: '00000000-0000-4000-8000-000000000702',
  versao: 1,
  instrumentoId: INSTRUMENT.id,
  descricao: 'Certificado para quem concluir a formação',
  referencia: null,
};

const COMPLETA: Goal = {
  id: '00000000-0000-4000-8000-000000000801',
  versao: 2,
  projetoId: PROJECT.id,
  ordem: 1,
  origem: 'EDITAL',
  objetivo: 'Promover a formação artística de jovens',
  descricao: 'Oficinas de dança com 120 participantes',
  indicador: 'Participantes com frequência mínima de 70%',
  modalidadeAfericao: 'QUANTITATIVA',
  parametroPlanejado: '120',
  unidade: 'participantes',
  periodoInicio: '2026-01-05',
  periodoFim: '2026-06-30',
  frequenciaApuracao: 'Mensal',
  formaComprovacao: 'Listas de presença',
  resultadoEsperado: null,
  requisitos: [
    { id: FREQUENCIA.id, referencia: FREQUENCIA.referencia, descricao: FREQUENCIA.descricao },
    { id: CERTIFICADO.id, referencia: null, descricao: CERTIFICADO.descricao },
  ],
  rascunho: false,
  camposFaltantes: [],
  responsavel: { id: '00000000-0000-4000-8000-000000000201', nome: 'Ana Pedagógica', ativo: true },
  setor: {
    id: '00000000-0000-4000-8000-000000000901',
    nome: 'Coordenação Pedagógica',
    ativo: true,
  },
  situacao: 'PENDENTE',
  alertaPrazo: null,
  resultado: null,
  comprovacoes: 0,
};

const ME = { usuarioId: '00000000-0000-4000-8000-000000000201', perfil: 'NUCLEO_PEDAGOGICO' };

const RASCUNHO: Goal = {
  ...COMPLETA,
  id: '00000000-0000-4000-8000-000000000802',
  versao: 1,
  ordem: 2,
  origem: 'PROJETO',
  descricao: 'Apresentação pública ao fim das oficinas',
  indicador: null,
  modalidadeAfericao: null,
  parametroPlanejado: null,
  unidade: null,
  periodoInicio: null,
  periodoFim: null,
  frequenciaApuracao: null,
  formaComprovacao: null,
  requisitos: [COMPLETA.requisitos[0]],
  rascunho: true,
  camposFaltantes: ['indicador', 'formaComprovacao', 'periodoInicio', 'periodoFim'],
};

const GOALS = `/projects/${PROJECT.id}/goals`;

type Route = (body: unknown, url: URL) => { status: number; body?: unknown };

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

async function signedInAs(perfil: string, routes: Record<string, Route>) {
  const calls: { key: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const key = `${init.method ?? 'GET'} ${new URL(url).pathname.replace(/^\/v1/, '')}`;
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
      calls.push({ key, body });
      if (key === 'POST /auth/login') {
        return json(200, { accessToken: 't', perfil, deveTrocarSenha: false });
      }
      const route = routes[key];
      if (!route) return json(404, { code: 'NOT_FOUND', message: key });
      const result = route(body, new URL(url));
      return json(result.status, result.body);
    }),
  );
  await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
  return calls;
}

function page(
  goals: Goal[],
  extra: Record<string, Route> = {},
  {
    instrument = INSTRUMENT,
    requirements = [FREQUENCIA, CERTIFICADO],
  }: { instrument?: Instrument; requirements?: Requirement[] } = {},
) {
  return {
    [`GET /instruments/${INSTRUMENT.id}`]: () => ({ status: 200, body: instrument }),
    [`GET /instruments/${INSTRUMENT.id}/requirements`]: () => ({
      status: 200,
      body: requirements,
    }),
    [`GET /projects/${PROJECT.id}`]: () => ({ status: 200, body: PROJECT }),
    [`GET ${GOALS}`]: () => ({ status: 200, body: goals }),
    [`GET /projects/${PROJECT.id}/reports`]: () => ({ status: 200, body: [] }),
    ...extra,
  };
}

function renderView(instrumentId = INSTRUMENT.id, { tab = 'metas' } = {}) {
  if (tab && !window.location.hash) window.location.hash = tab;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Toaster>
        <BreadcrumbsProvider>
          <HeaderBreadcrumbs />
          <ProjectGoalsView instrumentId={instrumentId} projectId={PROJECT.id} />
        </BreadcrumbsProvider>
      </Toaster>
    </QueryClientProvider>,
  );
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function openNew() {
  const [button] = await screen.findAllByRole('button', { name: 'Nova meta' });
  await vi.waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await screen.findByRole('dialog');
}

describe('metas do projeto', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    window.history.replaceState(null, '', window.location.pathname);
  });

  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
  });

  it('a aba de prazos abre o cadastro quando o projeto nao tem meta (CA-02b.5)', async () => {
    window.location.hash = 'prazos';
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([], {
        [`GET /projects/${PROJECT.id}/timeline`]: () => ({
          status: 200,
          body: {
            hoje: '2026-06-20',
            instrumento: {
              id: INSTRUMENT.id,
              numeroProcesso: INSTRUMENT.numeroProcesso,
              orgaoConcedente: INSTRUMENT.orgaoConcedente,
              vigenciaInicio: INSTRUMENT.vigenciaInicio,
              vigenciaFim: INSTRUMENT.vigenciaFim,
              ativo: true,
            },
            projeto: PROJECT,
            pendencias: { metas: 0, vencendo: 0, vencidas: 0, semResponsavel: 0 },
            metas: [],
            requisitos: [],
          },
        }),
      }),
    );
    renderView();

    await screen.findByText('Nenhuma meta cadastrada');
    const button = await screen.findByRole('button', { name: 'Nova meta' });
    await vi.waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('lista as metas com o rascunho identificado, sem acoes para quem so consulta', async () => {
    await signedInAs('ADMINISTRATIVO_FINANCEIRO', page([COMPLETA, RASCUNHO]));
    renderView();

    await screen.findByText('Apresentação pública ao fim das oficinas');
    const [, completa, rascunho] = screen.getAllByRole('row');
    expect(completa).toHaveTextContent('Responsável: Ana PedagógicaEquipe: Coordenação Pedagógica');
    expect(within(completa).queryByText('Rascunho')).not.toBeInTheDocument();
    expect(completa).toHaveTextContent(
      'Exigências atendidas: TR, item 24.1 · Certificado para quem concluir',
    );
    expect(within(completa).getAllByRole('cell')[0]).toHaveTextContent('120 participantes');
    expect(completa).toHaveTextContent('05/01/2026 a 30/06/2026');
    expect(within(rascunho).getByText('Rascunho')).toBeInTheDocument();
    expect(rascunho).toHaveTextContent(
      'Falta: indicador, meios de aferição, início do período, fim do período.',
    );
    expect(rascunho).toHaveTextContent('Período a definir');
    expect(screen.getByText('Coordenação Ana Pedagógica')).toBeInTheDocument();
    const trail = screen.getByRole('navigation', { name: 'Trilha de navegação' });
    expect(within(trail).getByRole('link', { name: /Parceria · Ministério/ })).toHaveAttribute(
      'href',
      `/instrumentos/${INSTRUMENT.id}`,
    );
    expect(within(trail).getByText(PROJECT.titulo)).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('button', { name: 'Nova meta' })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Ações da meta/ })[0]);
    await screen.findByRole('menuitem', { name: 'Ver comprovações' });
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Anexar comprovação',
      'Ver comprovações',
    ]);
  });

  it('relatorios emitidos aparecem so para quem le relatorios, sem aviso de erro para os demais', async () => {
    await signedInAs('ADMINISTRATIVO_FINANCEIRO', page([COMPLETA]));
    renderView();
    fireEvent.click(await screen.findByRole('tab', { name: 'Relatórios' }));
    expect(await screen.findByRole('heading', { name: 'Relatórios emitidos' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Passos do relatório' })).toBeInTheDocument();
    cleanup();
    clearLocalSession();

    const calls = await signedInAs('CONCEDENTE_AUDITORIA', page([COMPLETA]));
    renderView();
    fireEvent.click(await screen.findByRole('tab', { name: 'Relatórios' }));
    expect(
      await screen.findByRole('heading', { name: 'Relatório de Execução do Objeto' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Relatórios emitidos' })).not.toBeInTheDocument();
    expect(calls).not.toContain(`GET /projects/${PROJECT.id}/reports`);
  });

  it('com uma parte so, o cabecalho e a trilha mostram o projeto sem o nivel das partes', async () => {
    await signedInAs(
      'ADMINISTRATIVO_FINANCEIRO',
      page([COMPLETA], {
        [`GET /instruments/${INSTRUMENT.id}/projects`]: () => ({ status: 200, body: [PROJECT] }),
      }),
    );
    renderView();

    const trail = screen.getByRole('navigation', { name: 'Trilha de navegação' });
    const name = 'Parceria · Ministério do Desenvolvimento e Assistência Social';
    expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument();
    await vi.waitFor(() =>
      expect(
        within(trail)
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual(['Início', 'Projetos']),
    );
    expect(within(trail).getByText(name)).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Exigências e partes do projeto' })).toHaveAttribute(
      'href',
      `/instrumentos/${INSTRUMENT.id}?partes`,
    );
  });

  it('as abas separam metas, atividades e relatorios, e a aba fica no endereco', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', page([COMPLETA]));
    renderView(INSTRUMENT.id, { tab: '' });

    expect(await screen.findByRole('tab', { name: 'Visão geral' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await screen.findByRole('heading', { name: 'Metas por equipe' })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent?.replace(/\d+$/, ''))).toEqual([
      'Visão geral',
      'Metas',
      'Atividades',
      'Arquivos',
      'Relatórios',
      'Indicadores',
      'Plano de trabalho',
      'Prazos',
    ]);
    expect(screen.queryByRole('heading', { name: 'Atividades' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Atividades' }));

    expect(await screen.findByRole('heading', { name: 'Atividades' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#atividades');
    expect(screen.queryByRole('button', { name: 'Nova meta' })).not.toBeInTheDocument();
    cleanup();

    renderView();
    expect(await screen.findByRole('tab', { name: 'Atividades' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('cadastra a meta com os requisitos marcados e os parametros de afericao', async () => {
    const calls = await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([], { [`POST ${GOALS}`]: () => ({ status: 201, body: { ...COMPLETA, ordem: 1 } }) }),
    );
    renderView();

    await openNew();
    fill('Origem', 'EDITAL');
    fill('Objetivo', 'Promover a formação artística de jovens');
    fill('Descrição', 'Oficinas de dança com 120 participantes');
    fireEvent.click(screen.getByRole('checkbox', { name: /TR, item 24.1/ }));
    fill('Indicador', 'Participantes com frequência mínima de 70%');
    fill('Tipo de aferição', 'QUANTITATIVA');
    fill('Parâmetro planejado', '120');
    fill('Início', '2026-01-05');
    fill('Fim (prazo)', '2026-06-30');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(await screen.findByText('Meta 1 salva')).toBeInTheDocument();
    expect(calls.find((call) => call.key === `POST ${GOALS}`)?.body).toEqual({
      origem: 'EDITAL',
      objetivo: 'Promover a formação artística de jovens',
      descricao: 'Oficinas de dança com 120 participantes',
      requisitoIds: [FREQUENCIA.id],
      indicador: 'Participantes com frequência mínima de 70%',
      modalidadeAfericao: 'QUANTITATIVA',
      parametroPlanejado: '120',
      unidade: '',
      periodoInicio: '2026-01-05',
      periodoFim: '2026-06-30',
      frequenciaApuracao: '',
      formaComprovacao: '',
      resultadoEsperado: '',
      responsavelId: null,
      setorId: null,
    });
  });

  it('formulario sem origem, objetivo ou com fim antes do inicio nao chama a API', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', page([]));
    renderView();

    await openNew();
    fill('Início', '2026-06-01');
    fill('Fim (prazo)', '2026-05-31');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(await screen.findByText('Escolha a origem da meta.')).toBeInTheDocument();
    expect(screen.getByText('Informe o objetivo.')).toBeInTheDocument();
    expect(
      screen.getByText('O fim do período não pode ser anterior ao início.'),
    ).toBeInTheDocument();
    expect(calls.some((call) => call.key === `POST ${GOALS}`)).toBe(false);
  });

  it('periodo fora da execucao do projeto nao chama a API', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', page([]));
    renderView();

    await openNew();
    expect(
      screen.getByText('Dentro da execução do projeto, de 05/01/2026 a 20/07/2026.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Início')).toHaveAttribute('min', '2026-01-05');
    expect(screen.getByLabelText('Fim (prazo)')).toHaveAttribute('max', '2026-07-20');
    fill('Origem', 'EDITAL');
    fill('Objetivo', 'Ampliar o público');
    fill('Descrição', 'Apresentação aberta');
    fill('Início', '2026-01-04');
    fill('Fim (prazo)', '2026-07-21');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(
      await screen.findAllByText(
        'Escolha uma data dentro da execução do projeto, de 05/01/2026 a 20/07/2026.',
      ),
    ).toHaveLength(2);
    expect(calls.some((call) => call.key === `POST ${GOALS}`)).toBe(false);
  });

  it.each([
    ['GOAL_REQUIREMENT_REQUIRED', 'Relacione a meta a pelo menos um requisito do instrumento.'],
    [
      'REQUIREMENT_OUTSIDE_INSTRUMENT',
      'Escolha os requisitos entre os do instrumento deste projeto.',
    ],
  ])('recusa %s da API aparece junto dos requisitos', async (code, message) => {
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([], { [`POST ${GOALS}`]: () => ({ status: 400, body: { code, message } }) }),
    );
    renderView();

    await openNew();
    fill('Origem', 'INSTITUTO');
    fill('Objetivo', 'Ampliar o público');
    fill('Descrição', 'Apresentação aberta');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    const group = await screen.findByRole('group', { name: 'Exigências do instrumento atendidas' });
    expect(group).toHaveTextContent(message);
    expect(screen.getByRole('checkbox', { name: /TR, item 24.1/ })).toHaveFocus();
  });

  it('recusa do periodo pela API marca o fim do periodo', async () => {
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([], {
        [`POST ${GOALS}`]: () => ({
          status: 400,
          body: {
            code: 'INVALID_PERIOD',
            message: 'O fim do período não pode ser anterior ao início.',
          },
        }),
      }),
    );
    renderView();

    await openNew();
    fill('Origem', 'EDITAL');
    fill('Objetivo', 'Ampliar o público');
    fill('Descrição', 'Apresentação aberta');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(
      await screen.findByText('O fim do período não pode ser anterior ao início.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Fim (prazo)')).toHaveAttribute('aria-invalid', 'true');
  });

  it('sem carregar os requisitos, avisa e nao oferece cadastro nem edicao, so a situacao', async () => {
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([COMPLETA], {
        [`GET /instruments/${INSTRUMENT.id}/requirements`]: () => ({
          status: 500,
          body: { code: 'INTERNAL_ERROR', message: 'Erro interno. Tente novamente.' },
        }),
      }),
    );
    renderView();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar o projeto e as exigências dele',
    );
    await screen.findByText('Oficinas de dança com 120 participantes');
    expect(screen.queryByRole('button', { name: 'Nova meta' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ações da meta 1' }));
    expect(await screen.findByRole('menuitem', { name: 'Mudar situação' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Editar meta' })).not.toBeInTheDocument();
  });

  it('sem exigencias no instrumento, cadastra a meta sem a lista de exigencias', async () => {
    const calls = await signedInAs(
      'PRESIDENCIA_GESTAO',
      page(
        [],
        { [`POST ${GOALS}`]: () => ({ status: 201, body: { ...COMPLETA, requisitos: [] } }) },
        { requirements: [] },
      ),
    );
    renderView();

    await openNew();
    expect(
      screen.queryByRole('group', { name: 'Exigências do instrumento atendidas' }),
    ).not.toBeInTheDocument();
    fill('Origem', 'PROJETO');
    fill('Objetivo', 'Promover a formação artística de jovens');
    fill('Descrição', 'Oficinas de dança com 120 participantes');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(await screen.findByText(/salva$/)).toBeInTheDocument();
    expect(calls.find((call) => call.key === `POST ${GOALS}`)?.body).toMatchObject({
      requisitoIds: [],
    });
    expect(screen.queryByText(/Exigências atendidas:/)).not.toBeInTheDocument();
  });

  it('instrumento inativo nao oferece cadastro nem edicao', async () => {
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([COMPLETA], {}, { instrument: { ...INSTRUMENT, ativo: false } }),
    );
    renderView();

    expect(
      await screen.findByText('Projeto inativo: não recebe nem altera metas.'),
    ).toBeInTheDocument();
    await screen.findByText('Oficinas de dança com 120 participantes');
    expect(screen.queryByRole('button', { name: 'Nova meta' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ações da meta/ }));
    expect(await screen.findByRole('menuitem', { name: 'Ver comprovações' })).toBeInTheDocument();
    expect(screen.getAllByRole('menuitem')).toHaveLength(1);
  });

  it('no plano de projeto inativo, a gestao completa so a identificacao e nao ve texto das outras partes', async () => {
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page(
        [RASCUNHO],
        {
          [`GET /projects/${PROJECT.id}/plan-versions`]: () => ({
            status: 200,
            body: { versoes: [], repactuadas: [], foraDaVigencia: [] },
          }),
          [`GET /projects/${PROJECT.id}/files`]: () => ({ status: 200, body: [] }),
        },
        { instrument: { ...INSTRUMENT, ativo: false, numeroInstrumento: null } },
      ),
    );
    renderView(INSTRUMENT.id, { tab: 'plano' });

    const parts = await screen.findByRole('list', { name: 'Partes do plano de trabalho' });
    expect(within(parts).getByRole('button', { name: 'Completar identificação' })).toBeVisible();
    expect(within(parts).getAllByRole('button')).toHaveLength(1);
    expect(within(parts).queryByText(/a gestão/)).not.toBeInTheDocument();
  });

  it('edita a meta, apaga indicador, modalidade e prazo, e envia a versao lida', async () => {
    const calls = await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([COMPLETA], {
        [`PATCH /goals/${COMPLETA.id}`]: () => ({ status: 200, body: { ...COMPLETA, versao: 3 } }),
      }),
    );
    renderView();

    fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Editar meta' }));
    expect(screen.getByRole('checkbox', { name: /Certificado/ })).toBeChecked();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fill('Indicador', '');
    expect(screen.getByRole('status')).toHaveTextContent('Ao salvar, a meta volta a ser rascunho');
    fill('Tipo de aferição', '');
    fill('Fim (prazo)', '');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(await screen.findByText('Meta 1 salva')).toBeInTheDocument();
    expect(calls.find((call) => call.key.startsWith('PATCH'))?.body).toMatchObject({
      versao: 2,
      indicador: '',
      modalidadeAfericao: null,
      periodoInicio: COMPLETA.periodoInicio,
      periodoFim: null,
      requisitoIds: [FREQUENCIA.id, CERTIFICADO.id],
    });
  });

  it('depois de um conflito, mostra a versao atual e salva com ela', async () => {
    const patches: unknown[] = [];
    const fresh = { ...COMPLETA, versao: 5, objetivo: 'Formação artística e cidadã' };
    let lists = 0;
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([], {
        [`GET ${GOALS}`]: () => ({ status: 200, body: lists++ === 0 ? [COMPLETA] : [fresh] }),
        [`PATCH /goals/${COMPLETA.id}`]: (body) => {
          patches.push(body);
          return patches.length === 1
            ? { status: 409, body: { code: 'VERSION_CONFLICT', message: 'A meta foi alterada.' } }
            : { status: 200, body: { ...fresh, versao: 6 } };
        },
      }),
    );
    renderView();

    fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Editar meta' }));
    fill('Unidade', 'jovens');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(await screen.findByText(/Outra pessoa alterou esta meta/)).toBeInTheDocument();
    expect(screen.getByLabelText('Objetivo')).toHaveValue('Formação artística e cidadã');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(await screen.findByText('Meta 1 salva')).toBeInTheDocument();
    expect(patches[1]).toMatchObject({ versao: 5, objetivo: 'Formação artística e cidadã' });
  });

  it('lista na ordem das metas, com responsavel, setor e alerta de prazo', async () => {
    const andamento = {
      ...COMPLETA,
      situacao: 'EM_ANDAMENTO' as const,
      alertaPrazo: 'VENCENDO' as const,
    };
    const pendente = { ...RASCUNHO, responsavel: null, setor: null };
    const concluida = {
      ...COMPLETA,
      id: '00000000-0000-4000-8000-000000000803',
      ordem: 3,
      situacao: 'CONCLUIDA' as const,
    };
    await signedInAs('ADMINISTRATIVO_FINANCEIRO', page([concluida, andamento, pendente]));
    renderView();

    await screen.findByText('Apresentação pública ao fim das oficinas');
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows.map((row) => row.textContent?.slice(0, 11))).toEqual([
      '1 · Promove',
      '2 · Promove',
      '3 · Promove',
    ]);
    expect(rows[1]).toHaveTextContent('Sem responsável');
    expect(within(rows[0]).getAllByText('Prazo em até 30 dias')[0]).toBeInTheDocument();
  });

  it('quem responde pela meta muda a situacao dela, e so dela', async () => {
    const alheia = {
      ...RASCUNHO,
      responsavel: { id: '00000000-0000-4000-8000-000000000299', nome: 'Outra', ativo: true },
    };
    const calls = await signedInAs(
      'NUCLEO_PEDAGOGICO',
      page([COMPLETA, alheia], {
        'GET /auth/session': () => ({ status: 200, body: { ...ME, setor: null } }),
        [`PATCH /goals/${COMPLETA.id}/situation`]: () => ({
          status: 200,
          body: { ...COMPLETA, versao: 3, situacao: 'EM_ANDAMENTO' },
        }),
      }),
    );
    renderView();

    fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
    expect(screen.queryByRole('button', { name: 'Ações da meta 2' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Editar meta' })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Mudar situação' }));
    fireEvent.change(await screen.findByLabelText('Situação'), {
      target: { value: 'EM_ANDAMENTO' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar situação' }));

    expect(await screen.findByText('Meta 1: em andamento')).toBeInTheDocument();
    expect(calls.find((call) => call.key.endsWith('/situation'))?.body).toEqual({
      versao: 2,
      situacao: 'EM_ANDAMENTO',
    });
  });

  it('registra o resultado da meta quantitativa com o percentual calculado', async () => {
    const calls = await signedInAs(
      'NUCLEO_PEDAGOGICO',
      page([COMPLETA], {
        'GET /auth/session': () => ({ status: 200, body: { ...ME, setor: null } }),
        [`POST /goals/${COMPLETA.id}/results`]: (body) => ({
          status: 201,
          body: { id: 'r1', ...(body as object), percentual: 70, alcance: 'PARCIALMENTE_CUMPRIDA' },
        }),
      }),
    );
    renderView();

    fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Registrar resultado' }));
    expect(await screen.findByLabelText('Data de referência')).not.toHaveValue('');
    expect(screen.queryByLabelText('Alcance')).not.toBeInTheDocument();
    fill('Valor alcançado (participantes)', '84');
    expect(screen.getByRole('status')).toHaveTextContent(
      '70% do planejado · Parcialmente cumprida',
    );
    fill('Data de referência', '2026-06-30');
    fill('Descrição do resultado', '84 jovens concluíram com frequência mínima.');
    fireEvent.click(screen.getByRole('button', { name: 'Registrar resultado' }));

    expect(await screen.findByText('Resultado da meta 1 registrado')).toBeInTheDocument();
    expect(calls.find((call) => call.key.endsWith('/results'))?.body).toEqual({
      dataReferencia: '2026-06-30',
      descricao: '84 jovens concluíram com frequência mínima.',
      valorAlcancado: 84,
    });
  });

  it('na meta qualitativa, pede a classificacao do alcance e nao o valor', async () => {
    const qualitativa = { ...COMPLETA, modalidadeAfericao: 'QUALITATIVA' as const };
    const calls = await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([qualitativa], {
        [`POST /goals/${COMPLETA.id}/results`]: (body) => ({
          status: 201,
          body: { id: 'r1', ...(body as object), percentual: null },
        }),
      }),
    );
    renderView();

    fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Registrar resultado' }));
    await screen.findByLabelText('Alcance');
    expect(screen.queryByLabelText(/Valor alcançado/)).not.toBeInTheDocument();
    fill('Descrição do resultado', 'Apresentação pública realizada.');
    fireEvent.click(screen.getByRole('button', { name: 'Registrar resultado' }));
    expect(await screen.findByText('Escolha a classificação do alcance.')).toBeInTheDocument();
    expect(calls.some((call) => call.key.endsWith('/results'))).toBe(false);

    fill('Alcance', 'CUMPRIDA');
    fireEvent.click(screen.getByRole('button', { name: 'Registrar resultado' }));
    expect(await screen.findByText('Resultado da meta 1 registrado')).toBeInTheDocument();
    expect(calls.find((call) => call.key.endsWith('/results'))?.body).toMatchObject({
      alcance: 'CUMPRIDA',
      descricao: 'Apresentação pública realizada.',
    });
  });

  it('mostra o ultimo resultado na lista e nao oferece o registro na meta em rascunho', async () => {
    const comResultado = {
      ...COMPLETA,
      resultado: {
        id: 'r1',
        dataReferencia: '2026-06-30',
        descricao: 'x',
        valorAlcancado: 84,
        parametroPlanejado: 120,
        percentual: 70,
        alcance: 'PARCIALMENTE_CUMPRIDA' as const,
        registradoPor: { id: ME.usuarioId, nome: 'Ana Pedagógica' },
        registradoEm: '2026-06-30T12:00:00.000Z',
      },
    };
    await signedInAs('PRESIDENCIA_GESTAO', page([comResultado, RASCUNHO]));
    renderView();

    expect(
      await screen.findByText(
        'Resultado em 30/06/2026: 84 de 120 participantes (70%) · Parcialmente cumprida',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ações da meta 2' }));
    expect(await screen.findByRole('menuitem', { name: 'Mudar situação' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Registrar resultado' })).not.toBeInTheDocument();
  });

  it('parametro planejado decimal digitado aos poucos continua no mesmo campo', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', page([]));
    renderView();

    await openNew();
    fill('Tipo de aferição', 'QUANTITATIVA');
    const campo = screen.getByLabelText('Parâmetro planejado');
    for (const parcial of ['12', '12,', '12,5']) fill('Parâmetro planejado', parcial);
    expect(screen.getByLabelText('Parâmetro planejado')).toBe(campo);
    expect(campo).toHaveAttribute('inputmode', 'decimal');
    expect(campo).toHaveValue('12,5');
  });

  it('texto livre de meta qualitativa continua em texto ao trocar para quantitativa', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', page([]));
    renderView();

    await openNew();
    fill('Tipo de aferição', 'QUALITATIVA');
    fill('Parâmetro planejado', 'Apresentação pública');
    fill('Tipo de aferição', 'QUANTITATIVA');
    const campo = screen.getByLabelText('Parâmetro planejado');
    expect(campo).not.toHaveAttribute('inputmode', 'decimal');
    expect(campo).toHaveValue('Apresentação pública');
  });

  it('parametro planejado zero na meta quantitativa nao chama a API', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', page([]));
    renderView();

    await openNew();
    fill('Origem', 'EDITAL');
    fill('Objetivo', 'Ampliar o público');
    fill('Descrição', 'Apresentação aberta');
    fill('Tipo de aferição', 'QUANTITATIVA');
    expect(screen.getByLabelText('Parâmetro planejado')).toHaveAttribute('inputmode', 'decimal');
    fill('Parâmetro planejado', '0');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(
      await screen.findByText(
        'Na meta quantitativa, informe um número maior que zero, com até duas casas decimais.',
      ),
    ).toBeInTheDocument();
    expect(calls.some((call) => call.key === `POST ${GOALS}`)).toBe(false);
  });

  it('conflito na situacao fecha o dialogo, avisa e recarrega a lista', async () => {
    const calls = await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([COMPLETA], {
        [`PATCH /goals/${COMPLETA.id}/situation`]: () => ({
          status: 409,
          body: { code: 'VERSION_CONFLICT', message: 'A meta foi alterada.' },
        }),
      }),
    );
    renderView();

    fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Mudar situação' }));
    fireEvent.change(await screen.findByLabelText('Situação'), {
      target: { value: 'CONCLUIDA' },
    });
    const reads = () => calls.filter((call) => call.key === `GET ${GOALS}`).length;
    const before = reads();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar situação' }));

    expect(await screen.findByText('Outra pessoa alterou a meta 1')).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Situação da meta/ })).not.toBeInTheDocument();
      expect(reads()).toBeGreaterThan(before);
    });
  });

  it('reabrir meta concluida pede a justificativa e envia junto', async () => {
    const concluida = { ...COMPLETA, situacao: 'CONCLUIDA' as const, alertaPrazo: null };
    const calls = await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([concluida], {
        [`PATCH /goals/${COMPLETA.id}/situation`]: () => ({
          status: 200,
          body: { ...concluida, versao: 3, situacao: 'EM_ANDAMENTO' },
        }),
      }),
    );
    renderView();

    fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Mudar situação' }));
    expect(await screen.findByLabelText('Situação')).toHaveValue('CONCLUIDA');
    expect(screen.queryByLabelText('Justificativa')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Situação'), { target: { value: 'EM_ANDAMENTO' } });
    fireEvent.change(screen.getByLabelText('Justificativa'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar situação' }));

    expect(
      await screen.findByText('Informe a justificativa para reabrir a meta.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Justificativa')).toHaveFocus();
    expect(calls.some((call) => call.key.endsWith('/situation'))).toBe(false);

    fill('Justificativa', 'Oficina remarcada pela escola parceira.');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar situação' }));

    expect(await screen.findByText('Meta 1: em andamento')).toBeInTheDocument();
    expect(calls.find((call) => call.key.endsWith('/situation'))?.body).toEqual({
      versao: 2,
      situacao: 'EM_ANDAMENTO',
      justificativa: 'Oficina remarcada pela escola parceira.',
    });
  });

  it('recusa da justificativa pela API aparece no campo', async () => {
    const concluida = { ...COMPLETA, situacao: 'CONCLUIDA' as const, alertaPrazo: null };
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([concluida], {
        [`PATCH /goals/${COMPLETA.id}/situation`]: () => ({
          status: 400,
          body: {
            code: 'JUSTIFICATION_REQUIRED',
            message: 'Informe a justificativa para reabrir uma meta concluída.',
          },
        }),
      }),
    );
    renderView();

    fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Mudar situação' }));
    fireEvent.change(await screen.findByLabelText('Situação'), {
      target: { value: 'PENDENTE' },
    });
    fill('Justificativa', 'Motivo');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar situação' }));

    expect(
      await screen.findByText('Informe a justificativa para reabrir uma meta concluída.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Justificativa')).toHaveAttribute('aria-invalid', 'true');
  });

  it('responsavel de setor inativo nao preenche o setor executor', async () => {
    const setor = COMPLETA.setor!;
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([], {
        'GET /goals/eligible-owners': () => ({
          status: 200,
          body: [
            { id: ME.usuarioId, nome: 'Ana Pedagógica', setor: { id: setor.id, nome: setor.nome } },
          ],
        }),
        'GET /sectors': () => ({ status: 200, body: [{ ...setor, versao: 2, ativo: false }] }),
      }),
    );
    renderView();

    await openNew();
    await screen.findByRole('option', { name: 'Ana Pedagógica' });
    fill('Responsável', ME.usuarioId);
    expect(screen.getByLabelText('Equipe executora')).toHaveValue('');
  });

  it('sem responsaveis ou setores, avisa no formulario', async () => {
    await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([], {
        'GET /goals/eligible-owners': () => ({ status: 500 }),
        'GET /sectors': () => ({ status: 200, body: [] }),
      }),
    );
    renderView();

    await openNew();

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os responsáveis ou os setores.',
    );
    expect(screen.getByLabelText('Responsável')).toBeDisabled();
  });

  it('ao escolher o responsavel, o setor executor vem do setor dele', async () => {
    const setor = COMPLETA.setor!;
    const calls = await signedInAs(
      'PRESIDENCIA_GESTAO',
      page([], {
        'GET /goals/eligible-owners': () => ({
          status: 200,
          body: [
            { id: ME.usuarioId, nome: 'Ana Pedagógica', setor: { id: setor.id, nome: setor.nome } },
          ],
        }),
        'GET /sectors': () => ({ status: 200, body: [{ ...setor, versao: 1 }] }),
        [`POST ${GOALS}`]: () => ({ status: 201, body: COMPLETA }),
      }),
    );
    renderView();

    await openNew();
    fill('Origem', 'EDITAL');
    fill('Objetivo', 'Promover a formação artística de jovens');
    fill('Descrição', 'Oficinas de dança com 120 participantes');
    fireEvent.click(screen.getByRole('checkbox', { name: /TR, item 24.1/ }));
    await screen.findByRole('option', { name: 'Ana Pedagógica' });
    await screen.findByRole('option', { name: setor.nome });
    fill('Responsável', ME.usuarioId);
    expect(screen.getByLabelText('Equipe executora')).toHaveValue(setor.id);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar meta' }));

    expect(await screen.findByText('Meta 1 salva')).toBeInTheDocument();
    expect(calls.find((call) => call.key === `POST ${GOALS}`)?.body).toMatchObject({
      responsavelId: ME.usuarioId,
      setorId: setor.id,
    });
  });

  describe('filtros e quadro', () => {
    const outra = {
      ...RASCUNHO,
      responsavel: { id: '00000000-0000-4000-8000-000000000299', nome: 'Bruno', ativo: true },
      setor: { id: '00000000-0000-4000-8000-000000000902', nome: 'Comunicação', ativo: true },
    };
    const nucleo = {
      'GET /auth/session': () => ({
        status: 200,
        body: { ...ME, setor: { id: COMPLETA.setor?.id, nome: COMPLETA.setor?.nome } },
      }),
    };

    it('o nucleo entra vendo as metas do seu setor e pode ver todas', async () => {
      await signedInAs('NUCLEO_PEDAGOGICO', page([COMPLETA, outra], nucleo));
      renderView();

      const meuSetor = await screen.findByRole('button', { name: 'Da minha equipe' });
      expect(meuSetor).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByText('Oficinas de dança com 120 participantes')).toBeInTheDocument();
      expect(
        screen.queryByText('Apresentação pública ao fim das oficinas'),
      ).not.toBeInTheDocument();
      expect(screen.getByText('Exibindo 1 de 2 metas')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Todas' }));
      expect(
        await screen.findByText('Apresentação pública ao fim das oficinas'),
      ).toBeInTheDocument();
      expect(screen.getByText('Exibindo 2 de 2 metas')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'true');
    });

    it('lembra o filtro escolhido e volta ao padrao', async () => {
      await signedInAs('NUCLEO_PEDAGOGICO', page([COMPLETA, outra], nucleo));
      renderView();

      fireEvent.click(await screen.findByRole('button', { name: 'Prazo próximo ou vencido' }));
      expect(await screen.findByText('Nenhuma meta neste filtro')).toBeInTheDocument();
      cleanup();
      renderView();
      expect(
        await screen.findByRole('button', { name: 'Prazo próximo ou vencido' }),
      ).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(screen.getByRole('button', { name: 'Ver todas as metas' }));
      expect(
        await screen.findByText('Apresentação pública ao fim das oficinas'),
      ).toBeInTheDocument();
    });

    it('a gestao entra em todas e ve o quadro por situacao, com a acao no cartao', async () => {
      const andamento = { ...COMPLETA, situacao: 'EM_ANDAMENTO' as const };
      await signedInAs(
        'PRESIDENCIA_GESTAO',
        page([andamento, outra], {
          'GET /auth/session': () => ({
            status: 200,
            body: { usuarioId: 'gestao', perfil: 'PRESIDENCIA_GESTAO', setor: null },
          }),
        }),
      );
      renderView();

      expect(await screen.findByRole('button', { name: 'Todas' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.queryByRole('button', { name: 'Da minha equipe' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Minhas' }));
      expect(window.localStorage.getItem('cybersetor-metas-filtro-gestao')).toBe('MINHAS');
      fireEvent.click(await screen.findByRole('button', { name: 'Ver todas as metas' }));
      expect(screen.getByRole('button', { name: 'Todas' })).toHaveAttribute('aria-pressed', 'true');
      expect(window.localStorage.getItem('cybersetor-metas-filtro-gestao')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Quadro' }));

      const pendente = await screen.findByRole('region', { name: 'Pendente (1)' });
      const emAndamento = screen.getByRole('region', { name: 'Em andamento (1)' });
      expect(screen.getByRole('region', { name: 'Concluída (0)' })).toHaveTextContent(
        'Nenhuma meta.',
      );
      expect(pendente).toHaveTextContent('Responsável: BrunoEquipe: Comunicação');
      expect(within(emAndamento).getByText(/1 · Promover/)).toBeInTheDocument();
      fireEvent.click(within(emAndamento).getByRole('button', { name: 'Ações da meta 1' }));
      expect(await screen.findByRole('menuitem', { name: 'Mudar situação' })).toBeInTheDocument();
      expect(window.localStorage.getItem('cybersetor-metas-visao')).toBe('QUADRO');
    });
  });

  describe('equipes e arquivos', () => {
    const SEM_EQUIPE: Goal = {
      ...COMPLETA,
      id: '00000000-0000-4000-8000-000000000809',
      ordem: 2,
      objetivo: 'Divulgar as apresentações',
      setor: null,
      comprovacoes: 3,
    };
    const FILES = `/projects/${PROJECT.id}/files`;
    const ARQUIVO = {
      id: '00000000-0000-4000-8000-000000000a01',
      projetoId: PROJECT.id,
      pasta: 'EXECUCAO_TECNICA',
      metas: [{ id: COMPLETA.id, ordem: 1, objetivo: COMPLETA.objetivo }],
      atividade: null,
      dataReferencia: '2026-03-10',
      descricao: 'Lista de presença de março',
      nomeArquivo: 'presenca-marco.pdf',
      tipoConteudo: 'application/pdf',
      tamanho: 204800,
      enviadoPor: { id: 'gestao', nome: 'Gestão' },
      enviadoEm: '2026-03-11T12:00:00.000Z',
    };

    it('a gestao ve as metas por equipe por padrao, com o grupo sem equipe', async () => {
      await signedInAs(
        'PRESIDENCIA_GESTAO',
        page([COMPLETA, SEM_EQUIPE], {
          'GET /auth/session': () => ({
            status: 200,
            body: { usuarioId: 'gestao', perfil: 'PRESIDENCIA_GESTAO', setor: null },
          }),
        }),
      );
      renderView();

      const equipe = await screen.findByRole('region', { name: 'Coordenação Pedagógica (1)' });
      expect(within(equipe).getByText(/1 · Promover/)).toBeInTheDocument();
      const sem = screen.getByRole('region', { name: 'Sem equipe (1)' });
      expect(within(sem).getByText('Comprovações (3)')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Por equipe' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      fireEvent.click(screen.getByRole('button', { name: 'Por meta' }));
      expect(screen.queryByRole('region', { name: 'Sem equipe (1)' })).not.toBeInTheDocument();
      expect(window.localStorage.getItem('cybersetor-metas-visao')).toBe('LISTA');
    });

    it('quem nao e da gestao comeca na lista', async () => {
      await signedInAs(
        'NUCLEO_PEDAGOGICO',
        page([COMPLETA, SEM_EQUIPE], {
          'GET /auth/session': () => ({ status: 200, body: { ...ME, setor: null } }),
        }),
      );
      renderView();

      expect(await screen.findByRole('button', { name: 'Por meta' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.queryByRole('region', { name: 'Sem equipe (1)' })).not.toBeInTheDocument();
    });

    it('a aba Arquivos lista por pasta e esconde o fluxo de caixa do Nucleo', async () => {
      await signedInAs(
        'NUCLEO_PEDAGOGICO',
        page([COMPLETA], { [`GET ${FILES}`]: () => ({ status: 200, body: [ARQUIVO] }) }),
      );
      renderView();

      fireEvent.click(await screen.findByRole('tab', { name: 'Arquivos' }));
      const tecnica = await screen.findByRole('region', { name: 'Execução técnica (1)' });
      expect(within(tecnica).getByText('presenca-marco.pdf')).toBeInTheDocument();
      expect(within(tecnica).getByText('Metas: 1')).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Comunicação (0)' })).toBeInTheDocument();
      expect(screen.queryByRole('region', { name: /Fluxo de caixa/ })).not.toBeInTheDocument();
    });

    it('o financeiro ve o fluxo de caixa', async () => {
      await signedInAs(
        'ADMINISTRATIVO_FINANCEIRO',
        page([COMPLETA], { [`GET ${FILES}`]: () => ({ status: 200, body: [ARQUIVO] }) }),
      );
      renderView();

      fireEvent.click(await screen.findByRole('tab', { name: 'Arquivos' }));
      expect(await screen.findByRole('region', { name: 'Fluxo de caixa (0)' })).toBeInTheDocument();
    });

    it('anexa a comprovacao pela meta, com a execucao tecnica e a meta ja marcadas', async () => {
      const calls = await signedInAs(
        'PRESIDENCIA_GESTAO',
        page([COMPLETA], {
          [`POST ${FILES}`]: () => ({ status: 201, body: ARQUIVO }),
        }),
      );
      renderView();

      fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Anexar comprovação' }));
      const dialog = await screen.findByRole('dialog', { name: 'Enviar arquivo' });
      expect(within(dialog).getByLabelText('Pasta')).toHaveValue('EXECUCAO_TECNICA');
      expect(within(dialog).getByRole('checkbox', { name: /1 · Promover/ })).toBeChecked();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar arquivo' }));
      expect(await within(dialog).findByText('Escolha o arquivo.')).toBeInTheDocument();

      const file = new File(['%PDF-1.4'], 'presenca.pdf', { type: 'application/pdf' });
      fireEvent.change(within(dialog).getByLabelText('Arquivo'), { target: { files: [file] } });
      fireEvent.change(within(dialog).getByLabelText('Descrição'), {
        target: { value: 'Lista de presença de março' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar arquivo' }));

      expect(await screen.findByText('presenca-marco.pdf enviado')).toBeInTheDocument();
      const sent = calls.find((call) => call.key === `POST ${FILES}`)?.body as FormData;
      expect(sent.get('pasta')).toBe('EXECUCAO_TECNICA');
      expect(sent.getAll('metaIds')).toEqual([COMPLETA.id]);
      expect(sent.get('descricao')).toBe('Lista de presença de março');
      expect((sent.get('arquivo') as File).name).toBe('presenca.pdf');
    });

    it('remove o arquivo so com justificativa', async () => {
      const calls = await signedInAs(
        'PRESIDENCIA_GESTAO',
        page([COMPLETA], {
          [`GET ${FILES}`]: () => ({ status: 200, body: [ARQUIVO] }),
          [`POST /project-files/${ARQUIVO.id}/removal`]: () => ({ status: 200, body: ARQUIVO }),
        }),
      );
      renderView();

      fireEvent.click(await screen.findByRole('tab', { name: 'Arquivos' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Ações de presenca-marco.pdf' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Remover' }));
      const dialog = await screen.findByRole('dialog', { name: 'Remover arquivo' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Remover arquivo' }));
      expect(
        await within(dialog).findByText('Explique a remoção em 5 a 500 caracteres.'),
      ).toBeInTheDocument();

      fireEvent.change(within(dialog).getByLabelText('Justificativa'), {
        target: { value: 'Enviado em duplicidade' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Remover arquivo' }));

      expect(await screen.findByText('presenca-marco.pdf removido')).toBeInTheDocument();
      expect(
        calls.find((call) => call.key === `POST /project-files/${ARQUIVO.id}/removal`)?.body,
      ).toEqual({ justificativa: 'Enviado em duplicidade' });
    });

    describe('foco depois de remover pelo teclado', () => {
      const OUTRO = {
        ...ARQUIVO,
        id: '00000000-0000-4000-8000-000000000a02',
        nomeArquivo: 'fotos-abril.zip',
      };

      beforeEach(() => {
        Element.prototype.scrollIntoView = vi.fn();
      });
      afterEach(() => {
        delete (Element.prototype as Partial<Element>).scrollIntoView;
      });

      async function removeByKeyboard(files: (typeof ARQUIVO)[], name: string) {
        let listed = files;
        await signedInAs(
          'PRESIDENCIA_GESTAO',
          page([COMPLETA], {
            [`GET ${FILES}`]: () => ({ status: 200, body: listed }),
            [`POST /project-files/${ARQUIVO.id}/removal`]: () => {
              listed = listed.filter((file) => file.id !== ARQUIVO.id);
              return { status: 200, body: ARQUIVO };
            },
          }),
        );
        renderView();
        fireEvent.click(await screen.findByRole('tab', { name: 'Arquivos' }));
        const actions = await screen.findByRole('button', { name: `Ações de ${name}` });
        actions.focus();
        fireEvent.click(actions);
        const item = await screen.findByRole('menuitem', { name: 'Remover' });
        item.focus();
        fireEvent.click(item);
        const dialog = await screen.findByRole('dialog', { name: 'Remover arquivo' });
        fireEvent.change(within(dialog).getByLabelText('Justificativa'), {
          target: { value: 'Enviado em duplicidade' },
        });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Remover arquivo' }));
        expect(await screen.findByText(`${name} removido`)).toBeInTheDocument();
        await waitFor(() =>
          expect(screen.queryByRole('dialog', { name: 'Remover arquivo' })).not.toBeInTheDocument(),
        );
      }

      it('o foco vai para o arquivo seguinte da mesma pasta', async () => {
        await removeByKeyboard([ARQUIVO, OUTRO], 'presenca-marco.pdf');

        const next = screen.getByRole('button', { name: 'Ações de fotos-abril.zip' });
        await waitFor(() => expect(next).toHaveFocus());
        expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(next);
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
      });

      it('sem outro arquivo na pasta, o foco vai para o arquivo de outra pasta', async () => {
        const PLANO = {
          ...ARQUIVO,
          id: '00000000-0000-4000-8000-000000000a03',
          pasta: 'MONITORAMENTO',
          nomeArquivo: 'plano-de-monitoramento.pdf',
        };
        await removeByKeyboard([ARQUIVO, PLANO], 'presenca-marco.pdf');

        const next = screen.getByRole('button', { name: 'Ações de plano-de-monitoramento.pdf' });
        await waitFor(() => expect(next).toHaveFocus());
        expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toEqual([next]);
      });

      it('na segunda pasta, o foco vai para o arquivo seguinte dela e nao para a primeira pasta', async () => {
        const gestao = (n: number) => ({
          ...ARQUIVO,
          id: `00000000-0000-4000-8000-000000000b0${n}`,
          pasta: 'DOCUMENTOS_GESTAO',
          nomeArquivo: `ata-${n}.pdf`,
        });
        await removeByKeyboard([gestao(1), gestao(2), ARQUIVO, OUTRO], 'presenca-marco.pdf');

        const next = screen.getByRole('button', { name: 'Ações de fotos-abril.zip' });
        await waitFor(() => expect(next).toHaveFocus());
        expect(screen.getByRole('button', { name: 'Ações de ata-1.pdf' })).not.toHaveFocus();
      });

      it('sem nenhum arquivo, o foco vai para Enviar arquivo sem rolar a pagina', async () => {
        await removeByKeyboard([ARQUIVO], 'presenca-marco.pdf');

        const panel = screen.getByRole('tabpanel', { name: 'Arquivos' });
        expect(within(panel).getByText('Nenhum arquivo neste projeto')).toBeInTheDocument();
        const send = within(panel).getByRole('button', { name: 'Enviar arquivo' });
        await waitFor(() => expect(send).toHaveFocus());
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      });
    });
  });

  describe('painel da meta', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-03T15:00:00.000Z'));
    });
    afterEach(() => vi.useRealTimers());

    const ATIVIDADE = {
      id: '00000000-0000-4000-8000-000000000b01',
      versao: 1,
      projetoId: PROJECT.id,
      modalidade: { id: 'm', nome: 'Oficina', ativo: true },
      responsavel: { id: 'r', nome: 'Ana Pedagógica', ativo: true },
      titulo: 'Oficina de abertura',
      data: '2026-03-01',
      horaInicio: null,
      horaFim: null,
      cargaHorariaMinutos: null,
      local: 'Sede',
      metas: [{ id: COMPLETA.id, ordem: 1, objetivo: COMPLETA.objetivo }],
      inscricao: null,
    };
    const ANTIGO = {
      id: '00000000-0000-4000-8000-000000000a02',
      projetoId: PROJECT.id,
      pasta: 'EXECUCAO_TECNICA',
      metas: [{ id: COMPLETA.id, ordem: 1, objetivo: COMPLETA.objetivo }],
      atividade: null,
      dataReferencia: '2026-02-01',
      descricao: 'Lista de presença de fevereiro',
      nomeArquivo: 'presenca-fevereiro.pdf',
      tipoConteudo: 'application/pdf',
      tamanho: 1024,
      enviadoPor: { id: 'gestao', nome: 'Gestão' },
      enviadoEm: '2026-02-02T12:00:00.000Z',
    };
    const META: Goal = {
      ...COMPLETA,
      periodoFim: '2030-12-31',
      formaComprovacao: 'Listas de presença; Relatório fotográfico',
    };
    const GESTAO_ME = { usuarioId: 'gestao', perfil: 'PRESIDENCIA_GESTAO', setor: null };
    const COMUNICACAO = { id: 'comunicacao', nome: 'Comunicação', ativo: true };

    function panelRoutes(extra: Record<string, Route> = {}) {
      return page([META], {
        'GET /auth/session': () => ({ status: 200, body: GESTAO_ME }),
        [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [ATIVIDADE] }),
        [`GET /projects/${PROJECT.id}/files`]: () => ({ status: 200, body: [ANTIGO] }),
        [`GET /goals/${COMPLETA.id}/results`]: () => ({ status: 200, body: [] }),
        ...extra,
      });
    }

    async function openPanel() {
      window.localStorage.setItem('cybersetor-metas-visao', 'LISTA');
      renderView();
      fireEvent.click(await screen.findByRole('button', { name: /1 · Promover/ }));
      return screen.findByRole('dialog');
    }

    it('abre a ficha, os meios com a falta, as comprovacoes e as atividades ligadas', async () => {
      await signedInAs('PRESIDENCIA_GESTAO', panelRoutes());
      const panel = await openPanel();

      expect(within(panel).getByRole('heading', { name: COMPLETA.objetivo })).toBeInTheDocument();
      expect(await within(panel).findByText('Oficina de abertura')).toBeInTheDocument();
      expect(
        await within(panel).findByText('Falta: comprovação de Oficina de abertura, de 01/03/2026.'),
      ).toBeInTheDocument();
      expect(within(panel).getByText('Atenção')).toBeInTheDocument();
      expect(
        within(panel).getByText('falta comprovação de atividade já realizada'),
      ).toBeInTheDocument();
      const means = within(panel).getByRole('list', { name: 'Meios de aferição da meta 1' });
      expect(within(means).getAllByRole('listitem')).toHaveLength(2);
      expect(within(panel).getByText('presenca-fevereiro.pdf')).toBeInTheDocument();
      expect(within(panel).getByText('Nenhum resultado registrado.')).toBeInTheDocument();
      expect(within(panel).getByText('Coordenação Pedagógica')).toBeInTheDocument();

      fireEvent.click(within(panel).getByRole('button', { name: 'Voltar' }));
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('no painel largo, removida a ultima comprovacao, o foco fica no painel sem rolar a pagina', async () => {
      vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
      );
      Element.prototype.scrollIntoView = vi.fn();
      const SOLTO = {
        ...ANTIGO,
        id: '00000000-0000-4000-8000-000000000a04',
        metas: [],
        nomeArquivo: 'relatorio-solto.pdf',
      };
      let listed = [ANTIGO, SOLTO];
      await signedInAs(
        'PRESIDENCIA_GESTAO',
        panelRoutes({
          [`GET /projects/${PROJECT.id}/files`]: (_, url) => {
            const metaId = url.searchParams.get('metaId');
            const body = metaId
              ? listed.filter((file) => file.metas.some((meta) => meta.id === metaId))
              : listed;
            return { status: 200, body };
          },
          [`POST /project-files/${ANTIGO.id}/removal`]: () => {
            listed = listed.filter((file) => file.id !== ANTIGO.id);
            return { status: 200, body: ANTIGO };
          },
        }),
      );
      window.localStorage.setItem('cybersetor-metas-visao', 'LISTA');
      renderView();
      fireEvent.click(await screen.findByRole('button', { name: /1 · Promover/ }));
      const panel = await screen.findByRole('complementary', { name: COMPLETA.objetivo });
      const actions = await within(panel).findByRole('button', {
        name: 'Ações de presenca-fevereiro.pdf',
      });
      expect(within(panel).queryByText('relatorio-solto.pdf')).not.toBeInTheDocument();
      actions.focus();
      fireEvent.click(actions);
      const item = await screen.findByRole('menuitem', { name: 'Remover' });
      item.focus();
      fireEvent.click(item);
      const dialog = await screen.findByRole('dialog', { name: 'Remover arquivo' });
      fireEvent.change(within(dialog).getByLabelText('Justificativa'), {
        target: { value: 'Enviado em duplicidade' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Remover arquivo' }));
      expect(
        await within(panel).findByText('Nenhuma comprovação ligada a esta meta.'),
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: 'Remover arquivo' })).not.toBeInTheDocument(),
      );

      const heading = within(panel).getByRole('heading', { name: COMPLETA.objetivo });
      await waitFor(() => expect(heading).toHaveFocus());
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    });

    it('comprovacao com data igual ou posterior a atividade tira a falta', async () => {
      await signedInAs(
        'PRESIDENCIA_GESTAO',
        panelRoutes({
          [`GET /projects/${PROJECT.id}/files`]: () => ({
            status: 200,
            body: [{ ...ANTIGO, dataReferencia: '2026-03-01' }],
          }),
        }),
      );
      const panel = await openPanel();

      expect(await within(panel).findByText('No prazo')).toBeInTheDocument();
      expect(within(panel).queryByText(/^Falta:/)).not.toBeInTheDocument();
    });

    it('encaminha pela rota propria quando ela existe', async () => {
      const calls = await signedInAs(
        'PRESIDENCIA_GESTAO',
        panelRoutes({
          'GET /sectors': () => ({
            status: 200,
            body: [
              { ...COMPLETA.setor, versao: 1 },
              { ...COMUNICACAO, versao: 1 },
            ],
          }),
          [`POST /goals/${COMPLETA.id}/forward`]: () => ({
            status: 200,
            body: { ...META, setor: COMUNICACAO },
          }),
        }),
      );
      const panel = await openPanel();
      fireEvent.click(within(panel).getByRole('button', { name: 'Encaminhar para equipe' }));

      const dialog = await screen.findByRole('dialog', { name: 'Encaminhar a meta 1' });
      await within(dialog).findByRole('option', { name: 'Comunicação' });
      expect(within(dialog).getAllByRole('option')).toHaveLength(1);
      fireEvent.click(within(dialog).getByRole('button', { name: 'Encaminhar' }));

      expect(await screen.findByText('Meta 1 encaminhada para Comunicação')).toBeInTheDocument();
      expect(calls.find((call) => call.key === `POST /goals/${COMPLETA.id}/forward`)?.body).toEqual(
        { setorId: 'comunicacao', versao: COMPLETA.versao },
      );
      expect(calls.some((call) => call.key === `PATCH /goals/${COMPLETA.id}`)).toBe(false);
    });

    it('meta que sumiu nao e encaminhada pela edicao', async () => {
      const calls = await signedInAs(
        'PRESIDENCIA_GESTAO',
        panelRoutes({
          'GET /sectors': () => ({ status: 200, body: [{ ...COMUNICACAO, versao: 1 }] }),
          [`POST /goals/${COMPLETA.id}/forward`]: () => ({
            status: 404,
            body: { code: 'NOT_FOUND', message: 'Meta não encontrada.' },
          }),
          [`PATCH /goals/${COMPLETA.id}`]: () => ({
            status: 200,
            body: { ...META, setor: COMUNICACAO },
          }),
        }),
      );
      renderView();
      fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Encaminhar para equipe' }));
      const dialog = await screen.findByRole('dialog', { name: 'Encaminhar a meta 1' });
      await within(dialog).findByRole('option', { name: 'Comunicação' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Encaminhar' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'A meta não foi encontrada. Feche e confira a lista.',
      );
      expect(calls.some((call) => call.key === `POST /goals/${COMPLETA.id}/forward`)).toBe(true);
      expect(calls.some((call) => call.key === `PATCH /goals/${COMPLETA.id}`)).toBe(false);
    });

    it('a recusa do encaminhamento aparece em texto fixo, sem a mensagem da API', async () => {
      const answers = [
        {
          status: 400,
          body: { code: 'INVALID_SECTOR', message: 'Escolha o setor entre os ativos.' },
        },
        { status: 409, body: { code: 'CODIGO_NOVO', message: 'Mensagem crua da API' } },
      ];
      await signedInAs(
        'PRESIDENCIA_GESTAO',
        panelRoutes({
          'GET /sectors': () => ({ status: 200, body: [{ ...COMUNICACAO, versao: 1 }] }),
          [`POST /goals/${COMPLETA.id}/forward`]: () => answers.shift() ?? { status: 500 },
        }),
      );
      const panel = await openPanel();
      fireEvent.click(within(panel).getByRole('button', { name: 'Encaminhar para equipe' }));
      const dialog = await screen.findByRole('dialog', { name: 'Encaminhar a meta 1' });
      await within(dialog).findByRole('option', { name: 'Comunicação' });

      fireEvent.click(within(dialog).getByRole('button', { name: 'Encaminhar' }));
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'A equipe escolhida não está mais ativa. Escolha outra equipe.',
      );
      fireEvent.click(within(dialog).getByRole('button', { name: 'Encaminhar' }));
      await waitFor(() =>
        expect(within(dialog).getByRole('alert')).toHaveTextContent(
          'Não foi possível encaminhar. Tente de novo.',
        ),
      );
      expect(within(dialog).queryByText(/Mensagem crua da API/)).not.toBeInTheDocument();
    });

    it('a equipe da meta encaminha a meta', async () => {
      await signedInAs(
        'NUCLEO_PEDAGOGICO',
        page([COMPLETA], {
          'GET /auth/session': () => ({
            status: 200,
            body: { ...ME, usuarioId: 'outra', setor: COMPLETA.setor },
          }),
        }),
      );
      renderView();
      fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
      expect(
        await screen.findByRole('menuitem', { name: 'Encaminhar para equipe' }),
      ).toBeInTheDocument();
    });

    it('quem e de outra equipe nao encaminha', async () => {
      await signedInAs(
        'NUCLEO_PEDAGOGICO',
        page([COMPLETA], {
          'GET /auth/session': () => ({
            status: 200,
            body: { ...ME, usuarioId: 'outra', setor: COMUNICACAO },
          }),
        }),
      );
      window.localStorage.setItem('cybersetor-metas-filtro-outra', 'TODAS');
      renderView();
      fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
      await screen.findByRole('menuitem', { name: 'Ver comprovações' });
      expect(
        screen.queryByRole('menuitem', { name: 'Encaminhar para equipe' }),
      ).not.toBeInTheDocument();
    });

    describe('foco depois de encaminhar pelo menu da linha', () => {
      beforeEach(() => {
        Element.prototype.scrollIntoView = vi.fn();
      });

      afterEach(() => {
        delete (Element.prototype as Partial<Element>).scrollIntoView;
      });

      const DIVULGAR: Goal = {
        ...COMPLETA,
        id: '00000000-0000-4000-8000-000000000810',
        ordem: 2,
        objetivo: 'Divulgar as apresentações',
        setor: COMUNICACAO,
      };

      async function openForward(view: 'EQUIPE' | 'LISTA') {
        let goals = [META, DIVULGAR];
        await signedInAs(
          'PRESIDENCIA_GESTAO',
          panelRoutes({
            [`GET ${GOALS}`]: () => ({ status: 200, body: goals }),
            'GET /sectors': () => ({
              status: 200,
              body: [
                { ...COMPLETA.setor, versao: 1 },
                { ...COMUNICACAO, versao: 1 },
              ],
            }),
            [`POST /goals/${COMPLETA.id}/forward`]: () => {
              goals = [{ ...META, versao: META.versao + 1, setor: COMUNICACAO }, DIVULGAR];
              return { status: 200, body: goals[0] };
            },
          }),
        );
        window.localStorage.setItem('cybersetor-metas-visao', view);
        renderView();
        const actions = await screen.findByRole('button', { name: 'Ações da meta 1' });
        actions.focus();
        fireEvent.click(actions);
        const item = await screen.findByRole('menuitem', { name: 'Encaminhar para equipe' });
        item.focus();
        fireEvent.click(item);
        const dialog = await screen.findByRole('dialog', { name: 'Encaminhar a meta 1' });
        await within(dialog).findByRole('option', { name: 'Comunicação' });
        return { actions, dialog };
      }

      it('por equipe, o foco vai para as acoes da meta no grupo novo', async () => {
        const { actions, dialog } = await openForward('EQUIPE');
        fireEvent.click(within(dialog).getByRole('button', { name: 'Encaminhar' }));

        const group = await screen.findByRole('region', { name: 'Comunicação (2)' });
        const moved = await within(group).findByRole('button', { name: 'Ações da meta 1' });
        await waitFor(() => expect(moved).toHaveFocus());
        expect(actions).not.toBe(moved);
        expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(moved);
        expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
        expect(screen.getByText('Meta 1 encaminhada para Comunicação')).toBeInTheDocument();
      });

      it('por equipe, o Esc devolve o foco ao botao que abriu', async () => {
        const { actions, dialog } = await openForward('EQUIPE');
        fireEvent.keyDown(dialog, { key: 'Escape' });

        await waitFor(() =>
          expect(
            screen.queryByRole('dialog', { name: 'Encaminhar a meta 1' }),
          ).not.toBeInTheDocument(),
        );
        await waitFor(() => expect(actions).toHaveFocus());
      });

      it('pelo painel da meta, o foco volta ao botao do painel', async () => {
        let goals = [META, DIVULGAR];
        await signedInAs(
          'PRESIDENCIA_GESTAO',
          panelRoutes({
            [`GET ${GOALS}`]: () => ({ status: 200, body: goals }),
            'GET /sectors': () => ({ status: 200, body: [{ ...COMUNICACAO, versao: 1 }] }),
            [`POST /goals/${COMPLETA.id}/forward`]: () => {
              goals = [{ ...META, versao: META.versao + 1, setor: COMUNICACAO }, DIVULGAR];
              return { status: 200, body: goals[0] };
            },
          }),
        );
        const panel = await openPanel();
        const button = within(panel).getByRole('button', { name: 'Encaminhar para equipe' });
        button.focus();
        fireEvent.click(button);
        const dialog = await screen.findByRole('dialog', { name: 'Encaminhar a meta 1' });
        await within(dialog).findByRole('option', { name: 'Comunicação' });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Encaminhar' }));

        expect(await screen.findByText('Meta 1 encaminhada para Comunicação')).toBeInTheDocument();
        await waitFor(() => expect(button).toHaveFocus());
        expect(
          screen.getByRole('button', { name: 'Ações da meta 1', hidden: true }),
        ).not.toHaveFocus();
      });

      it('com o filtro da equipe, a meta encaminhada sai da lista e o foco vai para o filtro', async () => {
        let goals = [META, DIVULGAR];
        await signedInAs(
          'NUCLEO_PEDAGOGICO',
          panelRoutes({
            'GET /auth/session': () => ({
              status: 200,
              body: { ...ME, setor: { id: COMPLETA.setor?.id, nome: COMPLETA.setor?.nome } },
            }),
            [`GET ${GOALS}`]: () => ({ status: 200, body: goals }),
            'GET /sectors': () => ({ status: 200, body: [{ ...COMUNICACAO, versao: 1 }] }),
            [`POST /goals/${COMPLETA.id}/forward`]: () => {
              goals = [{ ...META, versao: META.versao + 1, setor: COMUNICACAO }, DIVULGAR];
              return { status: 200, body: goals[0] };
            },
          }),
        );
        window.localStorage.setItem('cybersetor-metas-visao', 'LISTA');
        renderView();
        const mine = await screen.findByRole('button', { name: 'Da minha equipe' });
        expect(mine).toHaveAttribute('aria-pressed', 'true');
        const actions = await screen.findByRole('button', { name: 'Ações da meta 1' });
        actions.focus();
        fireEvent.click(actions);
        const item = await screen.findByRole('menuitem', { name: 'Encaminhar para equipe' });
        item.focus();
        fireEvent.click(item);
        const dialog = await screen.findByRole('dialog', { name: 'Encaminhar a meta 1' });
        await within(dialog).findByRole('option', { name: 'Comunicação' });
        fireEvent.click(within(dialog).getByRole('button', { name: 'Encaminhar' }));

        expect(await screen.findByText('Meta 1 encaminhada para Comunicação')).toBeInTheDocument();
        await waitFor(() => expect(mine).toHaveFocus());
        expect(actions).not.toBeInTheDocument();
        expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(mine);
      });

      it('no quadro, com outra situacao, o foco vai para as acoes da meta na coluna nova', async () => {
        let goals = [META, DIVULGAR];
        await signedInAs(
          'PRESIDENCIA_GESTAO',
          panelRoutes({
            [`GET ${GOALS}`]: () => ({ status: 200, body: goals }),
            [`PATCH /goals/${COMPLETA.id}/situation`]: () => {
              goals = [{ ...META, versao: META.versao + 1, situacao: 'EM_ANDAMENTO' }, DIVULGAR];
              return { status: 200, body: goals[0] };
            },
          }),
        );
        window.localStorage.setItem('cybersetor-metas-visao', 'QUADRO');
        renderView();
        const pending = await screen.findByRole('region', { name: 'Pendente (2)' });
        const actions = within(pending).getByRole('button', { name: 'Ações da meta 1' });
        actions.focus();
        fireEvent.click(actions);
        const item = await screen.findByRole('menuitem', { name: 'Mudar situação' });
        item.focus();
        fireEvent.click(item);
        fireEvent.change(await screen.findByLabelText('Situação'), {
          target: { value: 'EM_ANDAMENTO' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Salvar situação' }));

        const column = await screen.findByRole('region', { name: 'Em andamento (1)' });
        const moved = await within(column).findByRole('button', { name: 'Ações da meta 1' });
        await waitFor(() => expect(moved).toHaveFocus());
        expect(actions).not.toBe(moved);
        expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(moved);
        expect(screen.getByText('Meta 1: em andamento')).toBeInTheDocument();
      });

      it('no quadro, o Esc na situacao devolve o foco ao botao que abriu', async () => {
        await signedInAs(
          'PRESIDENCIA_GESTAO',
          panelRoutes({ [`GET ${GOALS}`]: () => ({ status: 200, body: [META, DIVULGAR] }) }),
        );
        window.localStorage.setItem('cybersetor-metas-visao', 'QUADRO');
        renderView();
        const actions = await screen.findByRole('button', { name: 'Ações da meta 1' });
        actions.focus();
        fireEvent.click(actions);
        const item = await screen.findByRole('menuitem', { name: 'Mudar situação' });
        item.focus();
        fireEvent.click(item);
        fireEvent.keyDown(await screen.findByRole('dialog', { name: 'Situação da meta 1' }), {
          key: 'Escape',
        });

        await waitFor(() =>
          expect(
            screen.queryByRole('dialog', { name: 'Situação da meta 1' }),
          ).not.toBeInTheDocument(),
        );
        await waitFor(() => expect(actions).toHaveFocus());
      });

      it('por meta, a linha fica no lugar e o foco volta a ela', async () => {
        const { actions, dialog } = await openForward('LISTA');
        fireEvent.click(within(dialog).getByRole('button', { name: 'Encaminhar' }));

        expect(await screen.findByText('Meta 1 encaminhada para Comunicação')).toBeInTheDocument();
        await waitFor(() => expect(actions).toHaveFocus());
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      });

      it('por meta, com outra situacao, a linha fica no lugar sem rolar a pagina', async () => {
        let goals = [META, DIVULGAR];
        await signedInAs(
          'PRESIDENCIA_GESTAO',
          panelRoutes({
            [`GET ${GOALS}`]: () => ({ status: 200, body: goals }),
            [`PATCH /goals/${COMPLETA.id}/situation`]: () => {
              goals = [{ ...META, versao: META.versao + 1, situacao: 'EM_ANDAMENTO' }, DIVULGAR];
              return { status: 200, body: goals[0] };
            },
          }),
        );
        window.localStorage.setItem('cybersetor-metas-visao', 'LISTA');
        renderView();
        const actions = await screen.findByRole('button', { name: 'Ações da meta 1' });
        actions.focus();
        fireEvent.click(actions);
        const item = await screen.findByRole('menuitem', { name: 'Mudar situação' });
        item.focus();
        fireEvent.click(item);
        fireEvent.change(await screen.findByLabelText('Situação'), {
          target: { value: 'EM_ANDAMENTO' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Salvar situação' }));

        expect(await screen.findByText('Meta 1: em andamento')).toBeInTheDocument();
        await waitFor(() => expect(actions).toHaveFocus());
        expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
      });
    });
  });

  describe('etapas', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-12-03T15:00:00.000Z'));
    });
    afterEach(() => vi.useRealTimers());

    const MAE: Goal = {
      ...COMPLETA,
      id: '00000000-0000-4000-8000-000000000c01',
      numero: '1',
      metaPaiId: null,
      objetivo: 'Realizar o desfile',
      descricao: 'Realizar o desfile',
    };
    const ATRASADA: Goal = {
      ...COMPLETA,
      id: '00000000-0000-4000-8000-000000000c02',
      ordem: 1,
      numero: '1.1',
      metaPaiId: MAE.id,
      objetivo: 'Ensaio aberto',
      descricao: 'Ensaio aberto',
      periodoFim: '2026-02-28',
    };
    const NO_PRAZO: Goal = {
      ...ATRASADA,
      id: '00000000-0000-4000-8000-000000000c03',
      ordem: 2,
      numero: '1.2',
      objetivo: 'Desfile de encerramento',
      descricao: 'Desfile de encerramento',
      periodoFim: '2030-12-31',
    };
    const SOLTA: Goal = { ...RASCUNHO, numero: '2', metaPaiId: null };
    const GESTAO_ME = { usuarioId: 'gestao', perfil: 'PRESIDENCIA_GESTAO', setor: null };

    function stepsPage(extra: Record<string, Route> = {}) {
      return page([MAE, ATRASADA, NO_PRAZO, SOLTA], {
        'GET /auth/session': () => ({ status: 200, body: GESTAO_ME }),
        [`GET /goals/${ATRASADA.id}/results`]: () => ({ status: 200, body: [] }),
        ...extra,
      });
    }

    function renderByGoal() {
      window.localStorage.setItem('cybersetor-metas-visao', 'LISTA');
      renderView();
    }

    it('por meta, as etapas ficam sob a meta, com o numero e o pior sinal na meta', async () => {
      await signedInAs('PRESIDENCIA_GESTAO', stepsPage());
      renderByGoal();

      await screen.findByRole('button', { name: '1.2 · Desfile de encerramento' });
      const rows = screen.getAllByRole('row').slice(1);
      expect(rows.map((row) => row.textContent?.slice(0, 9))).toEqual([
        '1 · Reali',
        '1.1 · Ens',
        '1.2 · Des',
        '2 · Promo',
      ]);
      expect(rows[0]).toHaveTextContent('Atrasada1 etapa atrasada');
      expect(rows[0]).toHaveTextContent('2 etapas');
      expect(rows[1]).toHaveTextContent('Atrasadao prazo venceu em 28/02/2026');
      expect(screen.getByText('Exibindo 3 de 3 metas e etapas')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Ações da meta 1' }));
      await screen.findByRole('menuitem', { name: 'Nova etapa' });
      expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
        'Editar meta',
        'Nova etapa',
        'Colar etapas',
      ]);
    });

    it('o painel da meta lista as etapas e o da etapa leva a meta mae', async () => {
      await signedInAs('PRESIDENCIA_GESTAO', stepsPage());
      renderByGoal();

      fireEvent.click(await screen.findByRole('button', { name: '1 · Realizar o desfile' }));
      const panel = await screen.findByRole('dialog');
      expect(within(panel).getByText('1 etapa atrasada')).toBeInTheDocument();
      expect(within(panel).getByText('0 de 2')).toBeInTheDocument();
      const steps = within(panel).getByRole('list', { name: 'Etapas da meta 1' });
      fireEvent.click(within(steps).getByRole('button', { name: '1.1 · Ensaio aberto' }));

      const stepPanel = await screen.findByRole('dialog', { name: /Ensaio aberto/ });
      expect(within(stepPanel).getByText('Etapa da meta')).toBeInTheDocument();
      fireEvent.click(within(stepPanel).getByRole('button', { name: '1 · Realizar o desfile' }));
      expect(await screen.findByRole('list', { name: 'Etapas da meta 1' })).toBeInTheDocument();
    });

    it('nova etapa sai do menu da meta e vai com a meta mae', async () => {
      const calls = await signedInAs(
        'PRESIDENCIA_GESTAO',
        stepsPage({
          [`POST ${GOALS}`]: (body) => ({
            status: 201,
            body: { ...NO_PRAZO, ...(body as object), numero: '1.3' },
          }),
        }),
      );
      renderByGoal();

      fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 1' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Nova etapa' }));
      const dialog = await screen.findByRole('dialog', { name: 'Nova etapa na meta 1' });
      fill('Etapa', 'Avaliação final');
      fill('Descrição', 'Roda de conversa com as famílias');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar etapa' }));

      expect(await screen.findByText('Etapa 1.3 salva')).toBeInTheDocument();
      expect(calls.find((call) => call.key === `POST ${GOALS}`)?.body).toMatchObject({
        origem: MAE.origem,
        objetivo: 'Avaliação final',
        metaPaiId: MAE.id,
        setorId: MAE.setor?.id,
      });
    });

    it('colar etapas mostra a previa das linhas limpas e envia so elas', async () => {
      const calls = await signedInAs(
        'PRESIDENCIA_GESTAO',
        stepsPage({
          [`POST /goals/${SOLTA.id}/steps`]: () => ({ status: 201, body: [ATRASADA, NO_PRAZO] }),
        }),
      );
      renderByGoal();

      fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 2' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Colar etapas' }));
      const dialog = await screen.findByRole('dialog', { name: 'Colar etapas na meta 2' });
      fill('Etapas, uma por linha', '\n  \n');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Criar etapas' }));
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'Cole ao menos uma linha com o texto da etapa.',
      );
      expect(calls.some((call) => call.key === `POST /goals/${SOLTA.id}/steps`)).toBe(false);
      fill('Etapas, uma por linha', 'Etapa 2.1 - Inscrições\n\n2.2) Oficinas');
      const preview = within(dialog).getByRole('region', { name: 'Vai criar 2 etapas' });
      expect(
        within(preview)
          .getAllByRole('listitem')
          .map((item) => item.textContent),
      ).toEqual(['2.1Inscrições', '2.2Oficinas']);
      fireEvent.click(within(dialog).getByRole('button', { name: 'Criar etapas' }));

      expect(await screen.findByText('2 etapas criadas')).toBeInTheDocument();
      expect(calls.find((call) => call.key === `POST /goals/${SOLTA.id}/steps`)?.body).toEqual({
        linhas: ['Inscrições', 'Oficinas'],
      });
    });

    it('a recusa ao colar etapas aparece em texto fixo, sem a mensagem da API', async () => {
      const answers = [
        {
          status: 409,
          body: { code: 'GOAL_HAS_RESULTS', message: 'Texto da API sobre resultado' },
        },
        { status: 400, body: { code: 'VALIDATION_ERROR', message: 'Mensagem crua da API' } },
      ];
      await signedInAs(
        'PRESIDENCIA_GESTAO',
        stepsPage({
          [`POST /goals/${SOLTA.id}/steps`]: () => answers.shift() ?? { status: 500 },
        }),
      );
      renderByGoal();

      fireEvent.click(await screen.findByRole('button', { name: 'Ações da meta 2' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Colar etapas' }));
      const dialog = await screen.findByRole('dialog', { name: 'Colar etapas na meta 2' });
      fill('Etapas, uma por linha', 'Inscrições');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Criar etapas' }));
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'A meta já tem resultado registrado e não pode ser dividida em etapas.',
      );
      fireEvent.click(within(dialog).getByRole('button', { name: 'Criar etapas' }));
      await waitFor(() =>
        expect(within(dialog).getByRole('alert')).toHaveTextContent(
          'Não foi possível salvar. Tente de novo.',
        ),
      );
      expect(within(dialog).queryByText(/Texto da API|Mensagem crua/)).not.toBeInTheDocument();
    });

    it('a etapa nao oferece nova etapa, mas recebe resultado', async () => {
      await signedInAs('PRESIDENCIA_GESTAO', stepsPage());
      renderByGoal();

      fireEvent.click(await screen.findByRole('button', { name: 'Ações da etapa 1.1' }));
      await screen.findByRole('menuitem', { name: 'Editar etapa' });
      expect(screen.queryByRole('menuitem', { name: 'Nova etapa' })).not.toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: 'Registrar resultado' })).toBeInTheDocument();
    });

    it('situacao, resultado e comprovacoes da etapa dizem etapa e o numero dela', async () => {
      await signedInAs(
        'PRESIDENCIA_GESTAO',
        stepsPage({ [`GET /projects/${PROJECT.id}/files`]: () => ({ status: 200, body: [] }) }),
      );
      renderByGoal();

      const open = async (actions: string, item: string, dialog: string) => {
        fireEvent.click(await screen.findByRole('button', { name: actions }));
        fireEvent.click(await screen.findByRole('menuitem', { name: item }));
        return screen.findByRole('dialog', { name: dialog });
      };
      const close = async (dialog: HTMLElement) => {
        fireEvent.keyDown(dialog, { key: 'Escape' });
        await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      };

      await close(await open('Ações da meta 2', 'Mudar situação', 'Situação da meta 2'));
      await close(await open('Ações da etapa 1.1', 'Mudar situação', 'Situação da etapa 1.1'));
      await close(
        await open('Ações da etapa 1.1', 'Registrar resultado', 'Resultado da etapa 1.1'),
      );

      const goalFiles = await open('Ações da meta 2', 'Ver comprovações', 'Comprovações da meta 2');
      expect(
        await within(goalFiles).findByText('Nenhuma comprovação ligada a esta meta.'),
      ).toBeInTheDocument();
      await close(goalFiles);
      const stepFiles = await open(
        'Ações da etapa 1.1',
        'Ver comprovações',
        'Comprovações da etapa 1.1',
      );
      expect(
        await within(stepFiles).findByText('Nenhuma comprovação ligada a esta etapa.'),
      ).toBeInTheDocument();
    });

    it('o painel da etapa diz etapa quando nao ha comprovacao nem atividade', async () => {
      await signedInAs(
        'PRESIDENCIA_GESTAO',
        stepsPage({
          [`GET /projects/${PROJECT.id}/files`]: () => ({ status: 200, body: [] }),
          [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [] }),
        }),
      );
      renderByGoal();

      fireEvent.click(
        await screen.findByRole('button', { name: '2 · Promover a formação artística de jovens' }),
      );
      const goalPanel = await screen.findByRole('dialog');
      expect(
        await within(goalPanel).findByText('Nenhuma comprovação ligada a esta meta.'),
      ).toBeInTheDocument();
      expect(
        await within(goalPanel).findByText('Nenhuma atividade ligada a esta meta.'),
      ).toBeInTheDocument();
      fireEvent.keyDown(goalPanel, { key: 'Escape' });
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: '1.1 · Ensaio aberto' }));
      const stepPanel = await screen.findByRole('dialog', { name: /Ensaio aberto/ });
      expect(
        await within(stepPanel).findByText('Nenhuma comprovação ligada a esta etapa.'),
      ).toBeInTheDocument();
      expect(
        await within(stepPanel).findByText('Nenhuma atividade ligada a esta etapa.'),
      ).toBeInTheDocument();
    });

    it('os arquivos mostram a etapa pelo numero dela', async () => {
      const arquivo = {
        id: '00000000-0000-4000-8000-000000000c11',
        projetoId: PROJECT.id,
        pasta: 'EXECUCAO_TECNICA',
        metas: [{ id: NO_PRAZO.id, ordem: NO_PRAZO.ordem, objetivo: NO_PRAZO.objetivo }],
        atividade: null,
        dataReferencia: '2026-03-10',
        descricao: 'Fotos do desfile',
        nomeArquivo: 'desfile.pdf',
        tipoConteudo: 'application/pdf',
        tamanho: 1024,
        enviadoPor: { id: 'gestao', nome: 'Gestão' },
        enviadoEm: '2026-03-11T12:00:00.000Z',
      };
      await signedInAs(
        'PRESIDENCIA_GESTAO',
        stepsPage({
          [`GET /projects/${PROJECT.id}/files`]: () => ({ status: 200, body: [arquivo] }),
        }),
      );
      renderByGoal();

      fireEvent.click(await screen.findByRole('button', { name: '1.2 · Desfile de encerramento' }));
      const panel = await screen.findByRole('dialog', { name: /Desfile de encerramento/ });
      expect(await within(panel).findByText('Metas: 1.2')).toBeInTheDocument();
      expect(within(panel).queryByText('Metas: 2')).not.toBeInTheDocument();
      fireEvent.click(within(panel).getByRole('button', { name: /Fechar|Voltar/ }));
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: 'Ações da etapa 1.2' }));
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Ver comprovações' }));
      const evidence = await screen.findByRole('dialog', { name: 'Comprovações da etapa 1.2' });
      expect(await within(evidence).findByText('desfile.pdf')).toBeInTheDocument();
      expect(within(evidence).getByText('Metas: 1.2')).toBeInTheDocument();
      expect(within(evidence).queryByText('Metas: 2')).not.toBeInTheDocument();
      fireEvent.keyDown(evidence, { key: 'Escape' });
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      fireEvent.click(screen.getByRole('tab', { name: 'Arquivos' }));
      const tecnica = await screen.findByRole('region', { name: 'Execução técnica (1)' });
      expect(await within(tecnica).findByText('Metas: 1.2')).toBeInTheDocument();
      expect(within(tecnica).queryByText('Metas: 2')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Enviar arquivo' }));
      const upload = await screen.findByRole('dialog', { name: 'Enviar arquivo' });
      const options = within(upload)
        .getAllByRole('checkbox')
        .map((box) => box.closest('label')?.textContent);
      expect(options).toEqual([
        '1 · Realizar o desfile',
        '1.1 · Ensaio aberto',
        '1.2 · Desfile de encerramento',
        '2 · Promover a formação artística de jovens',
      ]);
    });
  });

  it('projeto inexistente mostra o aviso e o caminho de volta', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /instruments/${INSTRUMENT.id}`]: () => ({ status: 200, body: INSTRUMENT }),
    });
    renderView();

    expect(await screen.findByRole('alert')).toHaveTextContent('Projeto não encontrado.');
    expect(screen.getAllByRole('link', { name: /Parceria · Ministério/ })[0]).toBeInTheDocument();
  });

  it('projeto de outro instrumento aparece como nao encontrado', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', page([COMPLETA]));
    renderView('00000000-0000-4000-8000-000000000999');

    expect(await screen.findByRole('alert')).toHaveTextContent('Projeto não encontrado.');
  });
});
