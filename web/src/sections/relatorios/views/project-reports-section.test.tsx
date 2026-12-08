import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Report, ReportPdfLink, ReportPreview, ReportPreviewGoal } from '@/types/relatorios';
import { ProjectReportsSection } from './project-reports-section';

const PROJECT_ID = '00000000-0000-4000-8000-000000000301';
const SHA = 'a3f1c9e07b5d4e2f8a6b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f';

const REPORT: Report = {
  id: '00000000-0000-4000-8000-000000000401',
  projetoId: PROJECT_ID,
  versao: 1,
  periodoInicio: '2025-01-01',
  periodoFim: '2025-06-30',
  relatorioAnteriorId: null,
  motivoRetificacao: null,
  emitidoPor: { id: 'u1', nome: 'Beatriz Gestão' },
  criadoEm: '2025-07-02T17:30:00.000Z',
  metas: [],
  pdf: null,
};

const LINK: ReportPdfLink = {
  url: 'https://api.test/v1/files/token-assinado',
  expiraEm: '2025-07-02T17:35:00.000Z',
  nomeArquivo: 'relatorio-P01-2025-01-01-a-2025-06-30-v1.pdf',
  sha256: SHA,
  geradoEm: '2025-07-03T12:00:00.000Z',
};

type Route = (
  body?: unknown,
  searchParams?: URLSearchParams,
) => Response | { status: number; body?: unknown; headers?: Record<string, string> };

function json(status: number, body?: unknown, headers?: Record<string, string>): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers });
}

async function signedInAs(perfil: string, routes: Record<string, Route>) {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const parsed = new URL(url);
      const key = `${init.method ?? 'GET'} ${parsed.pathname.replace(/^\/v1/, '')}`;
      calls.push(`${key}${parsed.search}`);
      if (key === 'POST /auth/login') {
        return json(200, { accessToken: 't', perfil, deveTrocarSenha: false });
      }
      const route = routes[key];
      if (!route) return json(404, { code: 'NOT_FOUND', message: key });
      const parsedBody = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      const result = route(parsedBody, parsed.searchParams);
      if (result instanceof Response) return result;
      return json(result.status, result.body, result.headers);
    }),
  );
  await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
  return calls;
}

function renderSection(instrumentActive = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ProjectReportsSection projectId={PROJECT_ID} instrumentActive={instrumentActive} />
    </QueryClientProvider>,
  );
}

const LIST = `GET /projects/${PROJECT_ID}/reports`;
const PDF = `GET /projects/${PROJECT_ID}/reports/${REPORT.id}/pdf`;
const PREVIEW = `GET /projects/${PROJECT_ID}/report-preview`;
const RECTIFY = `POST /projects/${PROJECT_ID}/reports/${REPORT.id}/rectify`;
const EXPORT = `GET /projects/${PROJECT_ID}/export`;

describe('ProjectReportsSection', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(401, { code: 'UNAUTHENTICATED', message: 'Sem sessão' })),
    );
  });

  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('lista as versoes emitidas com a retificacao e o hash do PDF ja gerado', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [LIST]: () => ({
        status: 200,
        body: [
          {
            ...REPORT,
            id: 'v2',
            versao: 2,
            relatorioAnteriorId: REPORT.id,
            motivoRetificacao: 'Inclusão de comprovação e revisão de quantitativo.',
            pdf: null,
          },
          { ...REPORT, pdf: { sha256: SHA, geradoEm: LINK.geradoEm } },
        ],
      }),
    });
    renderSection();

    expect((await screen.findAllByText('Versão 2')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Retificação').length).toBeGreaterThan(0);
    expect(
      screen.getAllByText('Motivo: Inclusão de comprovação e revisão de quantitativo.').length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('Ainda não gerado').length).toBeGreaterThan(0);
    expect(screen.getAllByText('SHA-256 a3f1c9e07b5d…').length).toBeGreaterThan(0);
  });

  it('exibe o motivo da retificacao sem interacao extra para leitores e ignora versao sem motivo', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [LIST]: () => ({
        status: 200,
        body: [
          {
            ...REPORT,
            id: 'v2',
            versao: 2,
            relatorioAnteriorId: REPORT.id,
            motivoRetificacao: 'Correção de indicador consolidado.',
          },
          { ...REPORT, id: 'v1-blank', versao: 1, motivoRetificacao: '   ' },
          { ...REPORT, id: 'v0-null', versao: 0, motivoRetificacao: null },
        ],
      }),
    });
    renderSection();

    expect(
      (await screen.findAllByText('Motivo: Correção de indicador consolidado.')).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText(/^Motivo:\s*$/)).not.toBeInTheDocument();
  });

  it('sem relatorio emitido, explica onde as versoes vao aparecer', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', { [LIST]: () => ({ status: 200, body: [] }) });
    renderSection();

    expect(await screen.findByText('Nenhum relatório emitido neste projeto')).toBeInTheDocument();
  });

  it('perfil sem leitura de relatorios ve o motivo', async () => {
    await signedInAs('CONCEDENTE_AUDITORIA', {
      [LIST]: () => ({ status: 403, body: { code: 'FORBIDDEN', message: 'Sem permissão' } }),
    });
    renderSection();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O seu perfil não consulta relatórios emitidos.',
    );
  });

  it('prepara o PDF, mostra o SHA-256 e entrega o link para baixar', async () => {
    const calls = await signedInAs('ADMINISTRATIVO_FINANCEIRO', {
      [LIST]: () => ({ status: 200, body: [REPORT] }),
      [PDF]: () => ({ status: 200, body: LINK }),
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Baixar PDF' }));

    expect(await screen.findByLabelText('SHA-256 do arquivo')).toHaveValue(SHA);
    expect(screen.getByRole('link', { name: /Baixar PDF/ })).toHaveAttribute('href', LINK.url);
    expect(calls.filter((call) => call === PDF)).toHaveLength(1);
    // A linha ganha o hash com a resposta do PDF, sem ler a lista de novo.
    expect(screen.getAllByText('SHA-256 a3f1c9e07b5d…').length).toBeGreaterThan(0);
    expect(calls.filter((call) => call === LIST)).toHaveLength(1);
  });

  it('com o dialogo aberto, renova o link antes de expirar', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let renewed = 0;
      await signedInAs('PRESIDENCIA_GESTAO', {
        [LIST]: () => ({ status: 200, body: [REPORT] }),
        [PDF]: () => {
          renewed += 1;
          return { status: 200, body: { ...LINK, url: `${LINK.url}?v=${renewed}` } };
        },
      });
      renderSection();

      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
        }),
      );
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Baixar PDF' }));
      expect(await screen.findByRole('link', { name: /Baixar PDF/ })).toHaveAttribute(
        'href',
        `${LINK.url}?v=1`,
      );

      await vi.advanceTimersByTimeAsync(4 * 60 * 1000);

      await vi.waitFor(() =>
        expect(screen.getByRole('link', { name: /Baixar PDF/ })).toHaveAttribute(
          'href',
          `${LINK.url}?v=2`,
        ),
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it('falha ao carregar a lista oferece tentar de novo', async () => {
    let attempts = 0;
    await signedInAs('PRESIDENCIA_GESTAO', {
      [LIST]: () => {
        attempts += 1;
        return attempts === 1
          ? { status: 500, body: { code: 'INTERNAL', message: 'erro' } }
          : { status: 200, body: [REPORT] };
      },
    });
    renderSection();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar os relatórios emitidos.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect((await screen.findAllByText('01/01/2025 a 30/06/2025')).length).toBeGreaterThan(0);
  });

  it('falha na geracao mostra o motivo e permite tentar de novo', async () => {
    let attempts = 0;
    await signedInAs('PRESIDENCIA_GESTAO', {
      [LIST]: () => ({ status: 200, body: [REPORT] }),
      [PDF]: () => {
        attempts += 1;
        return attempts === 1
          ? {
              status: 503,
              body: {
                code: 'REPORT_PDF_FAILED',
                message:
                  'Não foi possível gerar o PDF do relatório agora. Tente de novo em instantes.',
              },
            }
          : { status: 200, body: LINK };
      },
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Baixar PDF' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível gerar o PDF do relatório agora.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByLabelText('SHA-256 do arquivo')).toHaveValue(SHA);
  });

  it('oferece retificar apenas na versao mais recente para Presidencia e Gestao com instrumento ativo', async () => {
    const v2: Report = {
      ...REPORT,
      id: '00000000-0000-4000-8000-000000000402',
      versao: 2,
      relatorioAnteriorId: REPORT.id,
      motivoRetificacao: 'Revisão de metas.',
    };
    await signedInAs('PRESIDENCIA_GESTAO', {
      [LIST]: () => ({ status: 200, body: [v2, REPORT] }),
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
      }),
    );
    expect(await screen.findByRole('menuitem', { name: 'Baixar PDF' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Retificar relatório' })).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 2',
      }),
    );
    expect(
      await screen.findByRole('menuitem', { name: 'Retificar relatório' }),
    ).toBeInTheDocument();
  });

  it('oculta a acao de retificar para outros perfis ou quando o instrumento esta inativo', async () => {
    await signedInAs('ADMINISTRATIVO_FINANCEIRO', {
      [LIST]: () => ({ status: 200, body: [REPORT] }),
    });
    renderSection(true);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
      }),
    );
    expect(await screen.findByRole('menuitem', { name: 'Baixar PDF' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Retificar relatório' })).not.toBeInTheDocument();

    cleanup();
    await signedInAs('PRESIDENCIA_GESTAO', {
      [LIST]: () => ({ status: 200, body: [REPORT] }),
    });
    renderSection(false);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
      }),
    );
    expect(await screen.findByRole('menuitem', { name: 'Baixar PDF' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Retificar relatório' })).not.toBeInTheDocument();
  });

  it('exige motivo e nova justificativa quando resultado mudou, emitindo nova versao preservando a v1', async () => {
    const reportComMeta: Report = {
      ...REPORT,
      metas: [
        {
          id: 'rm-1',
          metaId: 'meta-1',
          resultadoMetaId: 'res-antigo',
          metaOrdem: 1,
          metaOrigem: 'PROJETO',
          metaObjetivo: 'Oficinas culturais',
          metaDescricao: 'Realizar oficinas no semestre',
          metaIndicador: 'Jovens atendidos',
          modalidadeAfericao: 'QUANTITATIVA',
          unidade: 'jovens',
          parametroPlanejado: 100,
          valorAlcancado: 50,
          percentual: 50,
          alcance: 'PARCIALMENTE_CUMPRIDA',
          resultadoDataReferencia: '2025-06-15',
          resultadoDescricao: '50 jovens na chamada inicial',
          justificativa: 'Chuva intensa na quinzena inicial.',
        },
      ],
    };

    const previewData: ReportPreview = {
      projeto: {
        id: PROJECT_ID,
        codigo: 'P01',
        titulo: 'Oficinas Culturais',
        instrumentoId: 'inst-1',
        inicio: '2025-01-01',
        fim: '2026-12-31',
      },
      periodo: { from: '2025-01-01', to: '2025-06-30' },
      metas: [
        {
          id: 'meta-1',
          ordem: 1,
          numero: '1',
          etapas: 0,
          origem: 'PROJETO',
          objetivo: 'Oficinas culturais',
          descricao: 'Realizar oficinas no semestre',
          indicador: 'Jovens atendidos',
          modalidadeAfericao: 'QUANTITATIVA',
          parametroPlanejado: '100',
          unidade: 'jovens',
          periodoInicio: '2025-01-01',
          periodoFim: '2025-06-30',
          situacao: 'EM_ANDAMENTO',
          rascunho: false,
          resultado: {
            id: 'res-novo',
            dataReferencia: '2025-06-28',
            descricao: '80 jovens após conferência de listas físicas',
            valorAlcancado: 80,
            parametroPlanejado: 100,
            percentual: 80,
            alcance: 'PARCIALMENTE_CUMPRIDA',
            registradoPor: { id: 'u2', nome: 'Ana' },
            registradoEm: '2025-06-28T10:00:00.000Z',
          },
          percentual: 80,
          status: 'PARCIALMENTE_CUMPRIDA',
        },
      ],
    };

    let reportsList: Report[] = [reportComMeta];
    let lastRectifyPayload: unknown = null;

    await signedInAs('PRESIDENCIA_GESTAO', {
      [LIST]: () => ({ status: 200, body: reportsList }),
      [PREVIEW]: () => ({ status: 200, body: previewData }),
      [RECTIFY]: (body) => {
        lastRectifyPayload = body;
        const payload = body as {
          motivo: string;
          justificativas?: { metaId: string; texto: string }[];
        };
        if (!payload.justificativas?.length) {
          return {
            status: 422,
            body: {
              code: 'REPORT_FINALIZATION_BLOCKED',
              message:
                'A emissão do relatório foi bloqueada porque há metas sem resultado registrado ou sem justificativa obrigatória.',
              details: {
                pendencias: [
                  {
                    metaId: 'meta-1',
                    ordem: 1,
                    descricao: 'Realizar oficinas no semestre',
                    motivo: 'SEM_JUSTIFICATIVA',
                    alcance: 'PARCIALMENTE_CUMPRIDA',
                    percentual: 80,
                  },
                ],
              },
            },
          };
        }

        const v2: Report = {
          ...reportComMeta,
          id: '00000000-0000-4000-8000-000000000402',
          versao: 2,
          relatorioAnteriorId: reportComMeta.id,
          motivoRetificacao: payload.motivo,
          criadoEm: '2025-07-10T14:00:00.000Z',
        };
        reportsList = [v2, reportComMeta];
        return { status: 201, body: v2 };
      },
    });

    renderSection();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Retificar relatório' }));

    // Exige motivo antes de enviar
    const emit = await screen.findByRole('button', { name: 'Emitir retificação' });
    await waitFor(() => expect(emit).toBeEnabled());
    fireEvent.click(emit);
    expect(await screen.findByText('Informe o motivo da retificação.')).toBeInTheDocument();

    // Indica que o resultado mudou após a versão 1 e vem com justificativa em branco
    const justificationInput = await screen.findByLabelText('Justificativa da meta 1');
    expect(justificationInput).toHaveValue('');
    expect(
      screen.getByText(
        /Novo resultado apurado após a versão 1: informe a justificativa atualizada/,
      ),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Motivo da retificação'), {
      target: { value: '  Conferência de listas físicas.  ' },
    });

    // Tenta retificar sem justificativa -> 422 REPORT_FINALIZATION_BLOCKED
    fireEvent.click(screen.getByRole('button', { name: 'Emitir retificação' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Retificação bloqueada por pendências',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('80%');

    // Preenche a nova justificativa e emite a versão 2
    fireEvent.change(justificationInput, {
      target: { value: '  Após reposição, restaram 20 vagas ociosas.  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Emitir retificação' }));

    expect((await screen.findAllByText('Versão 2')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Versão 1').length).toBeGreaterThan(0);
    expect(lastRectifyPayload).toEqual({
      motivo: 'Conferência de listas físicas.',
      justificativas: [{ metaId: 'meta-1', texto: 'Após reposição, restaram 20 vagas ociosas.' }],
    });
  });

  it('na retificacao, a etapa aparece pelo numero na justificativa e no bloqueio', async () => {
    const etapa: ReportPreviewGoal = {
      id: 'etapa-1',
      ordem: 1,
      numero: '1.1',
      etapas: 0,
      origem: 'PROJETO',
      objetivo: 'Oficinas culturais',
      descricao: 'Ensaios abertos',
      indicador: 'Ensaios',
      modalidadeAfericao: 'QUANTITATIVA',
      parametroPlanejado: '10',
      unidade: 'ensaios',
      periodoInicio: '2025-01-01',
      periodoFim: '2025-06-30',
      situacao: 'EM_ANDAMENTO',
      rascunho: false,
      resultado: {
        id: 'res-etapa',
        dataReferencia: '2025-06-28',
        descricao: '5 ensaios',
        valorAlcancado: 5,
        parametroPlanejado: 10,
        percentual: 50,
        alcance: 'PARCIALMENTE_CUMPRIDA',
        registradoPor: { id: 'u2', nome: 'Ana' },
        registradoEm: '2025-06-28T10:00:00.000Z',
      },
      percentual: 50,
      status: 'PARCIALMENTE_CUMPRIDA',
    };
    const meta: ReportPreviewGoal = {
      ...etapa,
      id: 'meta-1',
      numero: '1',
      etapas: 1,
      descricao: 'Oficinas no semestre',
      resultado: null,
      percentual: null,
      status: null,
    };
    await signedInAs('PRESIDENCIA_GESTAO', {
      [LIST]: () => ({ status: 200, body: [REPORT] }),
      [PREVIEW]: () => ({
        status: 200,
        body: {
          projeto: {
            id: PROJECT_ID,
            codigo: 'P01',
            titulo: 'Oficinas Culturais',
            instrumentoId: 'inst-1',
            inicio: '2025-01-01',
            fim: '2026-12-31',
          },
          periodo: { from: '2025-01-01', to: '2025-06-30' },
          metas: [meta, etapa],
        } satisfies ReportPreview,
      }),
      [RECTIFY]: () => ({
        status: 422,
        body: {
          code: 'REPORT_FINALIZATION_BLOCKED',
          message: 'Há metas pendentes.',
          details: {
            pendencias: [
              {
                metaId: 'etapa-1',
                ordem: 1,
                numero: '1.1',
                descricao: 'Ensaios abertos',
                motivo: 'SEM_JUSTIFICATIVA',
                alcance: 'PARCIALMENTE_CUMPRIDA',
                percentual: 50,
              },
            ],
          },
        },
      }),
    });

    renderSection();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Retificar relatório' }));
    expect(await screen.findByLabelText('Justificativa da etapa 1.1')).toHaveValue('');
    fireEvent.change(screen.getByLabelText('Motivo da retificação'), {
      target: { value: 'Conferência das listas.' },
    });
    const submit = screen.getByRole('button', { name: 'Emitir retificação' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Etapa 1.1 (Ensaios abertos):');
    expect(alert).not.toHaveTextContent('Meta 1');
  });

  describe('retificacao bloqueada depois que a meta mudou', () => {
    function previewWith(alcance: 'CUMPRIDA' | 'PARCIALMENTE_CUMPRIDA', resultadoId = 'res-1') {
      const percentual = alcance === 'CUMPRIDA' ? 100 : 50;
      return {
        projeto: {
          id: PROJECT_ID,
          codigo: 'P01',
          titulo: 'Oficinas Culturais',
          instrumentoId: 'inst-1',
          inicio: '2025-01-01',
          fim: '2026-12-31',
        },
        periodo: { from: '2025-01-01', to: '2025-06-30' },
        metas: [
          {
            id: 'meta-1',
            ordem: 1,
            numero: '1',
            etapas: 0,
            origem: 'PROJETO',
            objetivo: 'Oficinas culturais',
            descricao: 'Realizar oficinas no semestre',
            indicador: 'Jovens atendidos',
            modalidadeAfericao: 'QUANTITATIVA',
            parametroPlanejado: '100',
            unidade: 'jovens',
            periodoInicio: '2025-01-01',
            periodoFim: '2025-06-30',
            situacao: 'EM_ANDAMENTO',
            rascunho: false,
            resultado: {
              id: resultadoId,
              dataReferencia: '2025-06-28',
              descricao: 'Lista de presença',
              valorAlcancado: percentual,
              parametroPlanejado: 100,
              percentual,
              alcance,
              registradoPor: { id: 'u2', nome: 'Ana' },
              registradoEm: '2025-06-28T10:00:00.000Z',
            },
            percentual,
            status: alcance,
          },
        ],
      } satisfies ReportPreview;
    }

    const META_1_SEM_JUSTIFICATIVA = {
      metaId: 'meta-1',
      ordem: 1,
      descricao: 'Realizar oficinas no semestre',
      motivo: 'SEM_JUSTIFICATIVA',
    };
    const META_9_SEM_RESULTADO = {
      metaId: 'meta-9',
      ordem: 9,
      descricao: 'Meta fora da apuração',
      motivo: 'SEM_RESULTADO_REGISTRADO',
    };

    async function rectifyBlocked(previews: (ReportPreview | null)[], pendencias: unknown[]) {
      await signedInAs('PRESIDENCIA_GESTAO', {
        [LIST]: () => ({ status: 200, body: [REPORT] }),
        [PREVIEW]: () => {
          const next = previews.length > 1 ? previews.shift() : previews[0];
          return next
            ? { status: 200, body: next }
            : { status: 500, body: { code: 'INTERNAL', message: 'x' } };
        },
        [RECTIFY]: () => ({
          status: 422,
          body: { code: 'REPORT_FINALIZATION_BLOCKED', message: 'x', details: { pendencias } },
        }),
      });
      renderSection();
      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
        }),
      );
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Retificar relatório' }));
      fireEvent.change(await screen.findByLabelText('Motivo da retificação'), {
        target: { value: 'Conferência das listas.' },
      });
      const submit = screen.getByRole('button', { name: 'Emitir retificação' });
      await waitFor(() => expect(submit).toBeEnabled());
      submit.focus();
      fireEvent.click(submit);
    }

    it('mostra o que o bloqueio devolveu e, com a apuracao nova, pede a justificativa da meta', async () => {
      await rectifyBlocked(
        [previewWith('CUMPRIDA'), previewWith('PARCIALMENTE_CUMPRIDA', 'res-2')],
        [META_1_SEM_JUSTIFICATIVA, META_9_SEM_RESULTADO],
      );

      const alert = await screen.findByRole('alert');
      await waitFor(() => expect(alert).toHaveTextContent('Meta 9 (Meta fora da apuração):'));
      expect(alert).toHaveTextContent('Meta 1 (Realizar oficinas no semestre):');
      expect(await screen.findByLabelText('Justificativa da meta 1')).toHaveValue('');
    });

    it('sem a apuracao atualizada, segue a lista do bloqueio', async () => {
      await rectifyBlocked([previewWith('CUMPRIDA'), null], [META_1_SEM_JUSTIFICATIVA]);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Meta 1 (Realizar oficinas no semestre):',
      );
    });

    it('leva o foco ao que falta', async () => {
      await rectifyBlocked([previewWith('CUMPRIDA')], [META_9_SEM_RESULTADO]);

      const alert = await screen.findByRole('alert');
      await waitFor(() => expect(alert).toHaveFocus());
    });

    it('sem a lista do bloqueio, pede para recarregar em vez de nao mostrar nada', async () => {
      await rectifyBlocked([previewWith('CUMPRIDA')], []);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'A retificação foi bloqueada. Recarregue a página para ver o que falta.',
      );
    });

    it('com a apuracao nova resolvendo tudo, diz que ja da para retificar', async () => {
      await rectifyBlocked(
        [previewWith('CUMPRIDA'), previewWith('CUMPRIDA', 'res-2')],
        [{ ...META_1_SEM_JUSTIFICATIVA, motivo: 'SEM_RESULTADO_REGISTRADO' }],
      );

      const alert = await screen.findByRole('alert');
      await waitFor(() =>
        expect(alert).toHaveTextContent('Já está tudo resolvido. Emita a retificação de novo.'),
      );
      expect(alert).not.toHaveTextContent(/Recarregue/);
      expect(screen.getByRole('button', { name: 'Emitir retificação' })).toBeEnabled();
    });
  });

  it('nao vaza mensagem crua do servidor quando ocorre falha 500 ao retificar', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [LIST]: () => ({ status: 200, body: [REPORT] }),
      [PREVIEW]: () => ({
        status: 200,
        body: {
          projeto: {
            id: PROJECT_ID,
            codigo: 'P01',
            titulo: 'Projeto',
            instrumentoId: 'inst-1',
            inicio: '2025-01-01',
            fim: '2026-12-31',
          },
          periodo: { from: '2025-01-01', to: '2025-06-30' },
          metas: [],
        } satisfies ReportPreview,
      }),
      [RECTIFY]: () => ({
        status: 500,
        body: { code: 'INTERNAL', message: 'PrismaClientKnownRequestError: detalhe interno' },
      }),
    });

    renderSection();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Retificar relatório' }));
    fireEvent.change(await screen.findByLabelText('Motivo da retificação'), {
      target: { value: 'Ajuste formal.' },
    });
    const submit = screen.getByRole('button', { name: 'Emitir retificação' });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível retificar o relatório. Tente de novo.',
    );
    expect(screen.queryByText(/detalhe interno/)).not.toBeInTheDocument();
  });

  it('so retifica depois da apuracao, e a falha oferece tentar de novo', async () => {
    let attempts = 0;
    await signedInAs('PRESIDENCIA_GESTAO', {
      [LIST]: () => ({ status: 200, body: [REPORT] }),
      [PREVIEW]: () => {
        attempts += 1;
        return attempts === 1
          ? { status: 500, body: { code: 'INTERNAL', message: 'erro' } }
          : {
              status: 200,
              body: {
                projeto: {
                  id: PROJECT_ID,
                  codigo: 'P01',
                  titulo: 'Projeto',
                  instrumentoId: 'inst-1',
                  inicio: '2025-01-01',
                  fim: '2026-12-31',
                },
                periodo: { from: '2025-01-01', to: '2025-06-30' },
                metas: [],
              } satisfies ReportPreview,
            };
      },
    });

    renderSection();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do relatório de 01/01/2025 a 30/06/2025, versão 1',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Retificar relatório' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar a apuração das metas para retificar.',
    );
    const submit = screen.getByRole('button', { name: 'Emitir retificação' });
    expect(submit).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(submit).toBeEnabled());
  });

  it('exporta a planilha CSV quando escolhida, com a visao escolhida e salva com o nome do Content-Disposition (HU-13)', async () => {
    let downloadedName = '';
    let downloadedHref = '';
    const createObjectURL = vi.fn(() => 'blob:planilha-teste');
    const revokeObjectURL = vi.fn();
    class TestURL extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    }
    vi.stubGlobal('URL', TestURL);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download;
      downloadedHref = this.href;
    });

    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [LIST]: () => ({ status: 200, body: [REPORT] }),
      [EXPORT]: (_body, params) =>
        new Response('\uFEFFExportação de dados do projeto\r\nProjeto;P01', {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="exportacao-P01-${params?.get('from')}-a-${params?.get('to')}-${params?.get('visao')?.toLowerCase()}.csv"`,
          },
        }),
    });

    renderSection();

    fireEvent.click(await screen.findByRole('button', { name: 'Exportar planilha' }));

    expect(
      await screen.findByText(
        'Último resultado de cada meta até o fim do período, com resumo por alcance.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Cada resultado registrado no período, para acompanhar a evolução.'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Início do período'), {
      target: { value: '2025-04-01' },
    });
    fireEvent.change(screen.getByLabelText('Fim do período'), {
      target: { value: '2025-06-30' },
    });
    fireEvent.click(screen.getByRole('radio', { name: /Analítica/ }));
    fireEvent.click(screen.getByRole('radio', { name: /^CSV/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Baixar planilha' }));

    await waitFor(() =>
      expect(downloadedName).toBe('exportacao-P01-2025-04-01-a-2025-06-30-analitica.csv'),
    );
    expect(downloadedHref).toBe('blob:planilha-teste');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    expect(calls).toContain(`${EXPORT}?from=2025-04-01&to=2025-06-30&visao=ANALITICA&formato=csv`);
    clickSpy.mockRestore();
  });

  it('baixa em XLSX por padrao, para abrir no Excel e no Google Planilhas (HU-13, CA-13.1)', async () => {
    let downloadedName = '';
    class TestURL extends URL {
      static createObjectURL = vi.fn(() => 'blob:planilha-xlsx');
      static revokeObjectURL = vi.fn();
    }
    vi.stubGlobal('URL', TestURL);
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloadedName = this.download;
    });

    const calls = await signedInAs('ADMINISTRATIVO_FINANCEIRO', {
      [LIST]: () => ({ status: 200, body: [REPORT] }),
      [EXPORT]: () =>
        new Response(new Uint8Array([0x50, 0x4b, 0x03, 0x04]), {
          status: 200,
          headers: {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition':
              'attachment; filename="exportacao-P01-2025-04-01-a-2025-06-30-consolidada.xlsx"',
          },
        }),
    });

    renderSection();

    await screen.findByText('01/01/2025 a 30/06/2025');
    fireEvent.click(screen.getByRole('button', { name: 'Exportar planilha' }));
    expect(await screen.findByRole('radio', { name: /Excel \(XLSX\)/ })).toBeChecked();
    expect(
      screen.getByText('Abre direto no Excel, no LibreOffice e no Google Planilhas.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Início do período')).toHaveValue('2025-01-01');
    expect(screen.getByLabelText('Fim do período')).toHaveValue('2025-06-30');

    fireEvent.change(screen.getByLabelText('Início do período'), {
      target: { value: '2025-04-01' },
    });
    fireEvent.change(screen.getByLabelText('Fim do período'), {
      target: { value: '2025-06-30' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Baixar planilha' }));

    await waitFor(() =>
      expect(downloadedName).toBe('exportacao-P01-2025-04-01-a-2025-06-30-consolidada.xlsx'),
    );
    expect(calls).toContain(
      `${EXPORT}?from=2025-04-01&to=2025-06-30&visao=CONSOLIDADA&formato=xlsx`,
    );
    clickSpy.mockRestore();
  });

  it('recusa periodo invertido antes de chamar a API e trata erros 400, 403 e 500 na exportacao', async () => {
    let statusToReturn = 400;
    const calls = await signedInAs('ADMINISTRATIVO_FINANCEIRO', {
      [LIST]: () => ({ status: 200, body: [] }),
      [EXPORT]: () => {
        if (statusToReturn === 400) {
          return {
            status: 400,
            body: {
              code: 'INVALID_PERIOD',
              message: 'A data inicial (from) não pode ser posterior à data final (to).',
            },
          };
        }
        if (statusToReturn === 403) {
          return { status: 403, body: { code: 'FORBIDDEN', message: 'Sem permissão' } };
        }
        return {
          status: 500,
          body: { code: 'INTERNAL', message: 'Error: falha interna no banco' },
        };
      },
    });

    renderSection();
    fireEvent.click(await screen.findByRole('button', { name: 'Exportar planilha' }));

    // 1. Período invertido é barrado no formulário sem chamar a rota
    fireEvent.change(await screen.findByLabelText('Início do período'), {
      target: { value: '2025-06-30' },
    });
    fireEvent.change(screen.getByLabelText('Fim do período'), {
      target: { value: '2025-04-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Baixar planilha' }));

    expect(
      await screen.findByText('A data final não pode ser anterior à data inicial.'),
    ).toBeInTheDocument();
    expect(calls.some((call) => call.startsWith(EXPORT))).toBe(false);

    // 2. Erro 400 INVALID_PERIOD vindo da API marca o campo final
    fireEvent.change(screen.getByLabelText('Início do período'), {
      target: { value: '2025-01-01' },
    });
    fireEvent.change(screen.getByLabelText('Fim do período'), {
      target: { value: '2025-06-30' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Baixar planilha' }));

    expect(
      await screen.findByText('A data inicial (from) não pode ser posterior à data final (to).'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Fim do período')).toHaveAttribute('aria-invalid', 'true');

    // 3. Erro 403 exibe mensagem clara de perfil
    statusToReturn = 403;
    fireEvent.click(screen.getByRole('button', { name: 'Baixar planilha' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'O seu perfil não exporta dados do projeto.',
      ),
    );

    // 4. Erro 500 não vaza texto cru do servidor
    statusToReturn = 500;
    fireEvent.click(screen.getByRole('button', { name: 'Baixar planilha' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Não foi possível exportar a planilha. Tente de novo.',
      ),
    );
    expect(screen.queryByText(/falha interna no banco/)).not.toBeInTheDocument();
  });

  it('oculta o botao de exportar planilha para perfis que nao consultam projetos', async () => {
    await signedInAs('CONCEDENTE_AUDITORIA', {
      [LIST]: () => ({ status: 403, body: { code: 'FORBIDDEN', message: 'Sem permissão' } }),
    });
    renderSection();

    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Exportar planilha' })).not.toBeInTheDocument();
  });
});
