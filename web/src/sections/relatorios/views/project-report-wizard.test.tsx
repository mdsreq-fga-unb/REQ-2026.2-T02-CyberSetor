import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { clearLocalSession, signIn } from '@/auth/session';
import { Toaster } from '@/components/ui/toast';
import type { GoalReach } from '@/types/metas';
import type { Report, ReportPreview, ReportPreviewGoal } from '@/types/relatorios';
import { ProjectReportWizard } from './project-report-wizard';

const PROJECT_ID = '00000000-0000-4000-8000-000000000010';

function goal(
  id: string,
  ordem: number,
  objetivo: string,
  alcance: GoalReach | null,
  rascunho = false,
): ReportPreviewGoal {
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
    resultado: alcance
      ? {
          id: `resultado-${id}`,
          dataReferencia: '2026-10-20',
          descricao: 'Lista de presença',
          valorAlcancado: alcance === 'CUMPRIDA' ? 40 : 20,
          parametroPlanejado: 40,
          percentual: alcance === 'CUMPRIDA' ? 100 : 50,
          alcance,
          registradoPor: { id: 'u1', nome: 'Maria Clara' },
          registradoEm: '2026-10-21T12:00:00.000Z',
        }
      : null,
    percentual: alcance ? (alcance === 'CUMPRIDA' ? 100 : 50) : null,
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
    goal('m1', 1, 'Formar 40 jovens em percussão', 'CUMPRIDA'),
    goal('m2', 2, 'Realizar 40 ensaios abertos', 'PARCIALMENTE_CUMPRIDA'),
    goal('m3', 3, 'Gravar um disco', null, true),
  ],
};

const REPORT = {
  id: 'r1',
  projetoId: PROJECT_ID,
  versao: 1,
  periodoInicio: '2026-10-01',
  periodoFim: '2026-10-31',
  relatorioAnteriorId: null,
  motivoRetificacao: null,
  emitidoPor: { id: 'u1', nome: 'Júlia Castro' },
  criadoEm: '2026-11-30T15:00:00.000Z',
  metas: [],
  pdf: null,
} as Report;

type Route = (body: unknown) => { status: number; body?: unknown };

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

async function signedInAs(perfil: string, routes: Record<string, Route>) {
  const calls: { key: string; search: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const parsed = new URL(url);
      const key = `${init.method ?? 'GET'} ${parsed.pathname.replace(/^\/v1/, '')}`;
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ key, search: parsed.search, body });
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

const PREVIEW_ROUTE = {
  [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({ status: 200, body: PREVIEW }),
};

function renderWizard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ProjectReportWizard
        projectId={PROJECT_ID}
        projectStart="2026-02-01"
        projectEnd="2026-12-31"
      />
    </QueryClientProvider>,
  );
}

function chooseOctober() {
  fireEvent.click(screen.getByRole('radio', { name: 'Outras datas' }));
  fireEvent.change(screen.getByLabelText('Data inicial'), { target: { value: '2026-10-01' } });
  fireEvent.change(screen.getByLabelText('Data final'), { target: { value: '2026-10-31' } });
  fireEvent.click(screen.getByRole('button', { name: 'Conferir o período' }));
}

function step(name: string) {
  const steps = screen.getByRole('list', { name: 'Passos do relatório' });
  return within(steps).getByRole('button', { name: new RegExp(name) });
}

describe('ProjectReportWizard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T15:00:00.000Z'));
  });

  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('confere, justifica e emite o relatorio do periodo escolhido', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      ...PREVIEW_ROUTE,
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({ status: 201, body: REPORT }),
    });
    renderWizard();

    expect(screen.getByText(/O relatório oficial é o apresentado ao financiador/)).toBeVisible();
    chooseOctober();

    expect(await screen.findByText('Meta 1 · Formar 40 jovens em percussão')).toBeInTheDocument();
    expect(
      screen.getByText('Planejado: 40 jovens · Resultado: 20 jovens em 20/10/2026'),
    ).toBeInTheDocument();
    expect(screen.getByText('Fora do relatório, em rascunho: meta 3.')).toBeInTheDocument();
    expect(calls.find((call) => call.key.endsWith('/report-preview'))?.search).toBe(
      '?from=2026-10-01&to=2026-10-31',
    );

    fireEvent.click(step('Emitir'));
    expect(
      screen.getByText('meta não atingida integralmente sem justificativa registrada', {
        exact: false,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Emitir relatório' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Justificar' }));
    fireEvent.change(screen.getByLabelText('Justificativa da meta 2'), {
      target: { value: 'Chuvas cancelaram dez ensaios.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Seguir para a emissão' }));
    expect(screen.getByText('Nada pendente. O relatório pode ser emitido.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));

    expect(await screen.findByText('Relatório emitido · versão 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Baixar PDF' })).toBeInTheDocument();
    expect(calls.find((call) => call.key.endsWith('/finalize'))?.body).toEqual({
      from: '2026-10-01',
      to: '2026-10-31',
      justificativas: [{ metaId: 'm2', texto: 'Chuvas cancelaram dez ensaios.' }],
    });
  });

  it('depois da retificacao, o quadro da emissao mostra a versao atual do periodo', async () => {
    const september = {
      ...REPORT,
      id: 'r9',
      versao: 3,
      periodoInicio: '2026-09-01',
      periodoFim: '2026-09-30',
    } as Report;
    const rectified = {
      ...REPORT,
      id: 'r2',
      versao: 2,
      relatorioAnteriorId: REPORT.id,
      motivoRetificacao: 'Lista de presença conferida de novo.',
      emitidoPor: { id: 'u2', nome: 'Paulo Lima' },
      criadoEm: '2026-12-01T13:00:00.000Z',
    } as Report;
    let reports: Report[] = [september];
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      ...PREVIEW_ROUTE,
      [`GET /projects/${PROJECT_ID}/reports`]: () => ({ status: 200, body: reports }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => {
        reports = [REPORT, september];
        return { status: 201, body: REPORT };
      },
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <ProjectReportWizard
          projectId={PROJECT_ID}
          projectStart="2026-02-01"
          projectEnd="2026-12-31"
        />
      </QueryClientProvider>,
    );
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    fireEvent.click(step('Justificar'));
    fireEvent.change(screen.getByLabelText('Justificativa da meta 2'), {
      target: { value: 'Chuvas cancelaram dez ensaios.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Seguir para a emissão' }));
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));
    expect(await screen.findByText('Relatório emitido · versão 1')).toBeInTheDocument();

    reports = [rectified, REPORT, september];
    await act(() => client.invalidateQueries({ queryKey: ['reports', PROJECT_ID] }));

    expect(await screen.findByText('Relatório emitido · versão 2')).toBeInTheDocument();
    expect(screen.getByText(/emitido por Paulo Lima em 01\/12\/2026/)).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Passos do relatório' })).getByText(
        'versão 2 emitida',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Relatório emitido · versão 1')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Baixar PDF' }));
    await waitFor(() =>
      expect(calls.some((call) => call.key === `GET /projects/${PROJECT_ID}/reports/r2/pdf`)).toBe(
        true,
      ),
    );
  });

  it('o passo da emissao tem nome que se le inteiro, sem repetir a palavra', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', PREVIEW_ROUTE);
    renderWizard();

    const steps = within(screen.getByRole('list', { name: 'Passos do relatório' }));
    expect(
      steps.getByRole('button', { name: /^Conferir\s*resultado de cada meta$/ }),
    ).toBeInTheDocument();
    expect(steps.getByRole('button', { name: /^Emitir\s*relatório e PDF$/ })).toBeInTheDocument();
  });

  it('mostra o bloqueio devolvido pela API e mantem a emissao travada', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: { ...PREVIEW, metas: [PREVIEW.metas[0]] },
      }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 422,
        body: {
          code: 'REPORT_FINALIZATION_BLOCKED',
          message: 'Há metas pendentes.',
          details: {
            pendencias: [
              {
                metaId: 'm9',
                ordem: 9,
                descricao: 'Meta fora da prévia',
                motivo: 'SEM_RESULTADO_REGISTRADO',
              },
            ],
          },
        },
      }),
    });
    renderWizard();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');

    fireEvent.click(step('Emitir'));
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));

    expect(
      await screen.findByText('sem resultado registrado no período', { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getByText('Meta 9')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Emitir relatório' })).toBeDisabled();
  });

  it('o bloqueio por uma meta que mudou depois de abrir o assistente aparece no que falta e pode ser justificado', async () => {
    const before = { ...PREVIEW, metas: [PREVIEW.metas[0]] };
    const after = {
      ...PREVIEW,
      metas: [goal('m1', 1, 'Formar 40 jovens em percussão', 'PARCIALMENTE_CUMPRIDA')],
    };
    const previews = [before, after];
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: previews.length > 1 ? previews.shift() : previews[0],
      }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 422,
        body: {
          code: 'REPORT_FINALIZATION_BLOCKED',
          message: 'Há metas pendentes.',
          details: {
            pendencias: [
              {
                metaId: 'm1',
                ordem: 1,
                descricao: 'Formar 40 jovens em percussão',
                motivo: 'SEM_JUSTIFICATIVA',
              },
              {
                metaId: 'm9',
                ordem: 9,
                descricao: 'Meta fora da prévia',
                motivo: 'SEM_RESULTADO_REGISTRADO',
              },
            ],
          },
        },
      }),
    });
    renderWizard();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    fireEvent.click(step('Emitir'));
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));

    const missing = screen.getByRole('region', { name: 'O que falta para emitir' });
    expect(await within(missing).findByText('Meta 9')).toBeInTheDocument();
    expect(within(missing).getByText('Meta 1')).toBeInTheDocument();
    expect(within(missing).queryByText(/Nada pendente/)).not.toBeInTheDocument();

    fireEvent.click(await within(missing).findByRole('button', { name: 'Justificar' }));
    expect(await screen.findByLabelText('Justificativa da meta 1')).toBeInTheDocument();
  });

  it('o bloqueio da emissao leva o foco ao que falta, para quem usa o teclado', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: { ...PREVIEW, metas: [PREVIEW.metas[0]] },
      }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 422,
        body: {
          code: 'REPORT_FINALIZATION_BLOCKED',
          message: 'Há metas pendentes.',
          details: {
            pendencias: [
              {
                metaId: 'm9',
                ordem: 9,
                descricao: 'Meta fora da prévia',
                motivo: 'SEM_RESULTADO_REGISTRADO',
              },
            ],
          },
        },
      }),
    });
    renderWizard();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    fireEvent.click(step('Emitir'));
    await waitFor(() => expect(screen.getByRole('group', { name: 'Emitir' })).toHaveFocus());
    const emit = screen.getByRole('button', { name: 'Emitir relatório' });
    emit.focus();
    fireEvent.click(emit);

    const missing = screen.getByRole('region', { name: 'O que falta para emitir' });
    await within(missing).findByText('Meta 9');
    await waitFor(() => expect(missing).toHaveFocus());
  });

  it('o bloqueio da emissao avisa em texto fixo, sem a mensagem da API', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: { ...PREVIEW, metas: [PREVIEW.metas[0]] },
      }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 422,
        body: {
          code: 'REPORT_FINALIZATION_BLOCKED',
          message: 'Mensagem crua da API',
          details: { pendencias: [] },
        },
      }),
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <Toaster>
          <ProjectReportWizard
            projectId={PROJECT_ID}
            projectStart="2026-02-01"
            projectEnd="2026-12-31"
          />
        </Toaster>
      </QueryClientProvider>,
    );
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    fireEvent.click(step('Emitir'));
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));

    expect(await screen.findByText('Emissão do relatório bloqueada')).toBeInTheDocument();
    expect(
      screen.getByText('Resolva o que falta para emitir e tente de novo.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Mensagem crua da API')).not.toBeInTheDocument();
  });

  it('sem a previa atualizada, o que falta segue a lista do bloqueio', async () => {
    const previews = [{ status: 200, body: { ...PREVIEW, metas: [PREVIEW.metas[0]] } }];
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () =>
        previews.shift() ?? { status: 500, body: { code: 'INTERNAL', message: 'x' } },
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 422,
        body: {
          code: 'REPORT_FINALIZATION_BLOCKED',
          message: 'x',
          details: {
            pendencias: [
              {
                metaId: 'm1',
                ordem: 1,
                descricao: 'Formar 40 jovens em percussão',
                motivo: 'SEM_JUSTIFICATIVA',
              },
            ],
          },
        },
      }),
    });
    renderWizard();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    fireEvent.click(step('Emitir'));
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));

    const missing = screen.getByRole('region', { name: 'O que falta para emitir' });
    expect(await within(missing).findByText('Meta 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Emitir relatório' })).toBeDisabled();
  });

  it('o bloqueio sem a lista do que falta nao diz que nada esta pendente', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: { ...PREVIEW, metas: [PREVIEW.metas[0]] },
      }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 422,
        body: { code: 'REPORT_FINALIZATION_BLOCKED', message: 'x', details: { pendencias: [] } },
      }),
    });
    renderWizard();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    fireEvent.click(step('Emitir'));
    const missing = screen.getByRole('region', { name: 'O que falta para emitir' });
    expect(within(missing).getByText(/Nada pendente/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));

    expect(
      await within(missing).findByText(
        'A emissão foi bloqueada. Recarregue a página para ver o que falta.',
      ),
    ).toBeInTheDocument();
    expect(within(missing).queryByText(/Nada pendente/)).not.toBeInTheDocument();
  });

  it('com a previa nova resolvendo o bloqueio, diz que ja da para emitir de novo', async () => {
    const resolved = goal('m1', 1, 'Formar 40 jovens em percussão', 'CUMPRIDA');
    const previews = [
      { ...PREVIEW, metas: [PREVIEW.metas[0]] },
      { ...PREVIEW, metas: [{ ...resolved, resultado: { ...resolved.resultado!, id: 'novo' } }] },
    ];
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: previews.length > 1 ? previews.shift() : previews[0],
      }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 422,
        body: {
          code: 'REPORT_FINALIZATION_BLOCKED',
          message: 'x',
          details: {
            pendencias: [
              {
                metaId: 'm1',
                ordem: 1,
                descricao: 'Formar 40 jovens em percussão',
                motivo: 'SEM_RESULTADO_REGISTRADO',
              },
            ],
          },
        },
      }),
    });
    renderWizard();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    fireEvent.click(step('Emitir'));
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));

    const missing = screen.getByRole('region', { name: 'O que falta para emitir' });
    expect(
      await within(missing).findByText('Já está tudo resolvido. Emita o relatório de novo.'),
    ).toBeInTheDocument();
    expect(within(missing).queryByText(/Recarregue/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Emitir relatório' })).toBeEnabled();
  });

  it('a emissao recusada pelo periodo avisa em texto fixo, sem a mensagem da API', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: { ...PREVIEW, metas: [PREVIEW.metas[0]] },
      }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 400,
        body: { code: 'OUTSIDE_PROJECT_EXECUTION', message: 'Mensagem crua da API' },
      }),
    });
    renderWizard();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    fireEvent.click(step('Emitir'));
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));

    expect(
      await screen.findByText(
        'O período sai das datas de execução do projeto. Escolha datas dentro da execução e tente de novo.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Mensagem crua da API')).not.toBeInTheDocument();
  });

  it('a emissao recusada leva o foco ao aviso, para quem usa o teclado', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: { ...PREVIEW, metas: [PREVIEW.metas[0]] },
      }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 400,
        body: { code: 'OUTSIDE_PROJECT_EXECUTION', message: 'Mensagem crua da API' },
      }),
    });
    renderWizard();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    fireEvent.click(step('Emitir'));
    await waitFor(() => expect(screen.getByRole('group', { name: 'Emitir' })).toHaveFocus());
    const emit = screen.getByRole('button', { name: 'Emitir relatório' });
    emit.focus();
    fireEvent.click(emit);

    await waitFor(() =>
      expect(document.activeElement?.textContent).toBe(
        'O período sai das datas de execução do projeto. Escolha datas dentro da execução e tente de novo.',
      ),
    );
  });

  it('a recusa da previa aparece em texto fixo, sem a mensagem da API', async () => {
    const answers = [
      { status: 400, body: { code: 'INVALID_PERIOD', message: 'Mensagem crua da API' } },
      { status: 409, body: { code: 'CODIGO_NOVO', message: 'Outra mensagem crua' } },
    ];
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => answers.shift() ?? { status: 500 },
    });
    renderWizard();
    chooseOctober();

    expect(
      await screen.findByText(
        'O período não vale para a prévia. Volte ao passo Período e confira as datas.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(
      await screen.findByText('Não foi possível carregar a prévia do relatório. Tente de novo.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Mensagem crua|Outra mensagem/)).not.toBeInTheDocument();
  });

  it('a meta com etapas fica fora da conferencia e cada etapa aparece pelo numero', async () => {
    const step1 = { ...goal('e1', 1, 'Ensaios abertos', 'CUMPRIDA'), numero: '1.1' };
    const step2 = {
      ...goal('e2', 2, 'Desfile de encerramento', 'PARCIALMENTE_CUMPRIDA'),
      numero: '1.2',
    };
    const parent = { ...goal('m1', 1, 'Formar a bateria', null), numero: '1', etapas: 2 };
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: { ...PREVIEW, metas: [parent, step1, step2] },
      }),
      [`POST /projects/${PROJECT_ID}/reports/finalize`]: () => ({
        status: 422,
        body: {
          code: 'REPORT_FINALIZATION_BLOCKED',
          message: 'Há metas pendentes.',
          details: {
            pendencias: [
              {
                metaId: 'e9',
                ordem: 1,
                numero: '2.1',
                descricao: 'Etapa fora da prévia',
                motivo: 'SEM_RESULTADO_REGISTRADO',
              },
            ],
          },
        },
      }),
    });
    renderWizard();
    chooseOctober();

    expect(await screen.findByText('Etapa 1.1 · Ensaios abertos')).toBeInTheDocument();
    expect(screen.getByText('Etapa 1.2 · Desfile de encerramento')).toBeInTheDocument();
    expect(screen.queryByText(/Formar a bateria/)).not.toBeInTheDocument();

    fireEvent.click(step('Emitir'));
    expect(screen.getByText('2 de 2')).toBeInTheDocument();
    const pending = screen.getByRole('region', { name: 'O que falta para emitir' });
    expect(within(pending).getByText('Etapa 1.2')).toBeInTheDocument();
    expect(within(pending).queryByText('Meta 1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Justificar' }));
    fireEvent.change(screen.getByLabelText('Justificativa da etapa 1.2'), {
      target: { value: 'Chuva no dia do desfile.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Seguir para a emissão' }));
    expect(screen.getByText('Nada pendente. O relatório pode ser emitido.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Emitir relatório' }));

    expect(await screen.findByText('Etapa 2.1')).toBeInTheDocument();
  });

  it('a meta qualitativa sem parametro planejado mostra so o resultado', async () => {
    const qualitative = (id: string, ordem: number, objetivo: string, planned: string | null) => {
      const base = goal(id, ordem, objetivo, 'PARCIALMENTE_CUMPRIDA');
      return {
        ...base,
        modalidadeAfericao: 'QUALITATIVA',
        parametroPlanejado: planned,
        unidade: null,
        percentual: null,
        resultado: {
          ...base.resultado!,
          descricao: 'Ensaio técnico com metade das alas',
          valorAlcancado: null,
          parametroPlanejado: null,
          percentual: null,
        },
      } as ReportPreviewGoal;
    };
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT_ID}/report-preview`]: () => ({
        status: 200,
        body: {
          ...PREVIEW,
          metas: [
            qualitative('q1', 1, 'Ensaiar as alas', null),
            qualitative('q2', 2, 'Apresentar o enredo', 'Apresentação para a comunidade'),
          ],
        },
      }),
    });
    renderWizard();
    chooseOctober();

    const first = (await screen.findByText('Meta 1 · Ensaiar as alas')).closest('li');
    expect(first).toHaveTextContent(
      'Resultado: Ensaio técnico com metade das alas (em 20/10/2026)',
    );
    expect(first).not.toHaveTextContent('Planejado');
    expect(
      screen.getByText(
        'Planejado: Apresentação para a comunidade · Resultado: Ensaio técnico com metade das alas (em 20/10/2026)',
      ),
    ).toBeInTheDocument();
  });

  it('quem nao e da gestao confere o periodo sem emitir', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', PREVIEW_ROUTE);
    renderWizard();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');

    fireEvent.click(step('Justificar'));
    const justify = screen.getByRole('group', { name: 'Justificar' });
    const goal2 = within(justify).getByText('Meta 2 · Realizar 40 ensaios abertos').closest('li');
    expect(goal2).toHaveTextContent('A justificativa é escrita na emissão.');
    expect(within(goal2 as HTMLElement).queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Justificativa da meta 2')).not.toBeInTheDocument();
    expect(
      screen.getByText('A emissão e as justificativas são da Presidência e Gestão.'),
    ).toBeInTheDocument();

    fireEvent.click(step('Emitir'));
    expect(screen.queryByRole('button', { name: 'Emitir relatório' })).not.toBeInTheDocument();
    expect(screen.getByText(/A emissão é da Presidência e Gestão/)).toBeInTheDocument();
  });

  it('ao trocar de passo, o foco vai para o passo novo', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', PREVIEW_ROUTE);
    renderWizard();

    screen.getByRole('button', { name: 'Conferir o período' }).focus();
    chooseOctober();
    await screen.findByText('Meta 1 · Formar 40 jovens em percussão');
    await waitFor(() => expect(screen.getByRole('group', { name: 'Conferir' })).toHaveFocus());

    const forward = screen.getByRole('button', { name: 'Seguir para as justificativas' });
    forward.focus();
    fireEvent.click(forward);
    await waitFor(() => expect(screen.getByRole('group', { name: 'Justificar' })).toHaveFocus());

    const back = screen.getByRole('button', { name: 'Voltar' });
    back.focus();
    fireEvent.click(back);
    await waitFor(() => expect(screen.getByRole('group', { name: 'Conferir' })).toHaveFocus());
  });

  it('periodo invertido nao avanca', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', PREVIEW_ROUTE);
    renderWizard();

    fireEvent.click(screen.getByRole('radio', { name: 'Outras datas' }));
    fireEvent.change(screen.getByLabelText('Data inicial'), { target: { value: '2026-10-31' } });
    fireEvent.change(screen.getByLabelText('Data final'), { target: { value: '2026-10-01' } });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'A data inicial não pode ser posterior à data final.',
    );
    expect(screen.getByRole('button', { name: 'Conferir o período' })).toBeDisabled();
    expect(within(screen.getByRole('list')).queryByRole('button', { name: /Emitir/ })).toBeNull();
  });
});
