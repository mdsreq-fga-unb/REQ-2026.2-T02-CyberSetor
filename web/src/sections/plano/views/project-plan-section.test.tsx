import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLocalSession, signIn } from '@/auth/session';
import { Toaster } from '@/components/ui/toast';
import type { Perfil } from '@/auth/types';
import type { Instrument } from '@/types/instrumentos';
import type { Goal } from '@/types/metas';
import type { WorkPlan } from '@/types/plano';
import { ProjectPlanSection, type PlanActions } from './project-plan-section';

const PROJECT_ID = '00000000-0000-4000-8000-000000000010';
const PLAN = `GET /projects/${PROJECT_ID}/plan-versions`;
const CREATE = `POST /projects/${PROJECT_ID}/plan-versions`;

const GOAL = {
  id: 'meta-1',
  versao: 3,
  ordem: 1,
  objetivo: 'Formar jovens',
  parametroPlanejado: '100',
  periodoFim: '2026-06-30',
} as Goal;

const EMPTY: WorkPlan = { versoes: [], repactuadas: [], foraDaVigencia: [] };

const WITH_VERSION: WorkPlan = {
  versoes: [
    {
      id: 'v2',
      numero: 2,
      tipo: 'TERMO_ADITIVO',
      dataDocumento: '2026-07-01',
      documentoOrigem: 'Termo Aditivo 1/2026',
      publicacao: null,
      justificativa: null,
      vigenciaFimAnterior: null,
      vigenciaFimNova: null,
      registradoPor: { id: 'u1', nome: 'Beatriz Gestão' },
      criadoEm: '2026-07-02T13:00:00.000Z',
      metas: [],
    },
  ],
  repactuadas: [
    {
      metaId: 'meta-1',
      ordem: 1,
      objetivo: 'Formar jovens',
      unidade: 'participantes',
      previstoOriginal: '100',
      reprogramado: '120',
      realizado: 80,
      realizadoEm: '2026-05-01',
    },
  ],
  foraDaVigencia: ['meta-1'],
};

type Route = (body: unknown) => { status: number; body?: unknown };

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

async function signedIn(routes: Record<string, Route>, perfil: Perfil = 'PRESIDENCIA_GESTAO') {
  const calls: { key: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const key = `${init.method ?? 'GET'} ${new URL(url).pathname.replace(/^\/v1/, '')}`;
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ key, body });
      if (key === 'POST /auth/login') {
        return json(200, {
          accessToken: 't',
          perfil,
          deveTrocarSenha: false,
        });
      }
      const route = routes[key];
      if (!route) return json(404, { code: 'NOT_FOUND', message: key });
      const result = route(body);
      return json(result.status, result.body);
    }),
  );
  await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
  return calls;
}

function renderSection(canRegister = true, goals: Goal[] = [GOAL]) {
  window.localStorage.setItem('cybersetor-plano-visao', 'DOCUMENTO');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Toaster>
        <ProjectPlanSection projectId={PROJECT_ID} goals={goals} canRegister={canRegister} />
      </Toaster>
    </QueryClientProvider>,
  );
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('ProjectPlanSection', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('sem registro, mostra so a versao original, sem comparativo (CA-14.6)', async () => {
    await signedIn({ [PLAN]: () => ({ status: 200, body: EMPTY }) });
    renderSection();

    expect(await screen.findByText(/Pactuação original/)).toBeInTheDocument();
    expect(screen.queryByText('Metas repactuadas')).not.toBeInTheDocument();
  });

  it('mostra o comparativo, a versao e a meta fora da vigencia (CA-14.3, CA-14.5)', async () => {
    await signedIn({ [PLAN]: () => ({ status: 200, body: WITH_VERSION }) });
    renderSection();

    expect(await screen.findByText('Metas repactuadas')).toBeInTheDocument();
    expect(screen.getByText('100 participantes')).toBeInTheDocument();
    expect(screen.getByText('120 participantes')).toBeInTheDocument();
    expect(screen.getByText('80 participantes')).toBeInTheDocument();
    expect(screen.getByText(/Termo Aditivo 1\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/A meta 1 tem prazo fora da vigência/)).toBeInTheDocument();
  });

  it('a etapa aparece pelo numero dela no comparativo, na versao e no aviso de vigencia', async () => {
    const step = { ...GOAL, id: 'meta-2', ordem: 2, numero: '1.2', metaPaiId: GOAL.id } as Goal;
    const meta = { ...GOAL, numero: '1', metaPaiId: null } as Goal;
    const [version] = WITH_VERSION.versoes;
    const [repactuada] = WITH_VERSION.repactuadas;
    const changed = {
      metaId: '',
      ordem: 0,
      objetivo: '',
      parametroAntes: null,
      parametroDepois: null,
      periodoInicioAntes: null,
      periodoInicioDepois: null,
      periodoFimAntes: null,
      periodoFimDepois: null,
    };
    await signedIn({
      [PLAN]: () => ({
        status: 200,
        body: {
          versoes: [
            {
              ...version,
              metas: [
                { ...changed, metaId: meta.id, ordem: 1 },
                { ...changed, metaId: step.id, ordem: 2 },
              ],
            },
          ],
          repactuadas: [
            repactuada,
            { ...repactuada, metaId: step.id, ordem: 2, objetivo: 'Ensaio' },
          ],
          foraDaVigencia: [step.id],
        } satisfies WorkPlan,
      }),
    });
    renderSection(true, [meta, step]);

    const comparison = within(await screen.findByRole('region', { name: 'Metas repactuadas' }));
    expect(comparison.getByText('1 · Formar jovens')).toBeInTheDocument();
    expect(comparison.getByText('1.2 · Ensaio')).toBeInTheDocument();
    expect(screen.getByText('Metas repactuadas: 1, 1.2')).toBeInTheDocument();
    expect(
      screen.getByText('A etapa 1.2 tem prazo fora da vigência e precisa de revisão.'),
    ).toBeInTheDocument();
  });

  it('uma etapa repactuada e metas com etapas fora da vigencia saem pelo numero', async () => {
    const step = { ...GOAL, id: 'meta-2', ordem: 2, numero: '1.2', metaPaiId: GOAL.id } as Goal;
    const meta = { ...GOAL, numero: '1', metaPaiId: null } as Goal;
    const [version] = WITH_VERSION.versoes;
    await signedIn({
      [PLAN]: () => ({
        status: 200,
        body: {
          versoes: [{ ...version, metas: [{ ...version.metas[0], metaId: step.id, ordem: 2 }] }],
          repactuadas: [],
          foraDaVigencia: [meta.id, step.id],
        } satisfies WorkPlan,
      }),
    });
    renderSection(true, [meta, step]);

    expect(await screen.findByText('Etapa repactuada: 1.2')).toBeInTheDocument();
    expect(
      screen.getByText(
        'As metas e etapas 1, 1.2 têm prazo fora da vigência e precisam de revisão.',
      ),
    ).toBeInTheDocument();
  });

  it('sem permissao, nao oferece o registro', async () => {
    await signedIn({ [PLAN]: () => ({ status: 200, body: EMPTY }) });
    renderSection(false);

    await screen.findByText(/Pactuação original/);
    expect(
      screen.queryByRole('button', { name: 'Registrar aditivo, apostila ou ofício' }),
    ).not.toBeInTheDocument();
  });

  it('na nova versao, a etapa aparece e e rotulada pelo numero dela, sem repetir o rotulo da meta', async () => {
    const step = {
      ...GOAL,
      id: 'etapa-1',
      ordem: 1,
      metaPaiId: 'meta-2',
      numero: '2.1',
      objetivo: 'Ensaio geral',
    } as Goal;
    const calls = await signedIn({
      [PLAN]: () => ({ status: 200, body: EMPTY }),
      [CREATE]: () => ({ status: 201, body: { ...WITH_VERSION.versoes[0], numero: 2 } }),
    });
    renderSection(true, [{ ...GOAL, numero: '1' }, step]);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Registrar aditivo, apostila ou ofício' }),
    );
    fill('Data do documento', '2026-07-01');
    fill('Documento de origem', 'Termo Aditivo 1/2026');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByText('2.1 · Ensaio geral')).toBeInTheDocument();
    expect(screen.getByText('1 · Formar jovens')).toBeInTheDocument();
    expect(screen.getAllByLabelText('Novo parâmetro da meta 1')).toHaveLength(1);
    fill('Novo parâmetro da etapa 2.1', '3');
    fireEvent.click(screen.getByRole('button', { name: 'Registrar versão' }));

    expect(await screen.findByText('Versão 2 do plano registrada')).toBeInTheDocument();
    expect(calls.find((call) => call.key === CREATE)?.body).toMatchObject({
      metas: [{ metaId: 'etapa-1', versao: 3, parametroPlanejado: '3' }],
    });
  });

  it('registra o termo aditivo em duas etapas e envia so a meta alterada (CA-14.1)', async () => {
    const calls = await signedIn({
      [PLAN]: () => ({ status: 200, body: EMPTY }),
      [CREATE]: () => ({ status: 201, body: { ...WITH_VERSION.versoes[0], numero: 2 } }),
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Registrar aditivo, apostila ou ofício' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('Informe o documento de origem.')).toBeInTheDocument();

    fill('Data do documento', '2026-07-01');
    fill('Documento de origem', 'Termo Aditivo 1/2026');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    await screen.findByLabelText('Novo parâmetro da meta 1');
    fireEvent.click(screen.getByRole('button', { name: 'Registrar versão' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Informe a mudança de ao menos uma meta.',
    );
    fill('Novo parâmetro da meta 1', '120');
    fireEvent.click(screen.getByRole('button', { name: 'Registrar versão' }));

    expect(await screen.findByText('Versão 2 do plano registrada')).toBeInTheDocument();
    expect(calls.find((call) => call.key === CREATE)?.body).toEqual({
      tipo: 'TERMO_ADITIVO',
      dataDocumento: '2026-07-01',
      documentoOrigem: 'Termo Aditivo 1/2026',
      metas: [{ metaId: 'meta-1', versao: 3, parametroPlanejado: '120' }],
    });
  });

  it('o oficio exige publicacao, justificativa e vigencia, e dispensa meta (CA-14.4)', async () => {
    const calls = await signedIn({
      [PLAN]: () => ({ status: 200, body: EMPTY }),
      [CREATE]: () => ({ status: 201, body: { ...WITH_VERSION.versoes[0], numero: 2 } }),
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Registrar aditivo, apostila ou ofício' }),
    );
    fill('Tipo de documento', 'OFICIO');
    fill('Data do documento', '2026-07-01');
    fill('Documento de origem', 'Ofício 10/2026');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('Informe a publicação do ofício.')).toBeInTheDocument();

    fill('Publicação', 'DODF 120');
    fill('Novo fim da vigência', '2026-10-31');
    fill('Justificativa', 'Prazo reduzido pelo concedente.');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar versão' }));

    await waitFor(() =>
      expect(calls.find((call) => call.key === CREATE)?.body).toMatchObject({
        tipo: 'OFICIO',
        publicacao: 'DODF 120',
        justificativa: 'Prazo reduzido pelo concedente.',
        vigenciaFim: '2026-10-31',
        metas: [],
      }),
    );
  });

  it('recusa da API aparece no dialogo, e falha ao carregar oferece tentar de novo', async () => {
    let attempts = 0;
    await signedIn({
      [PLAN]: () => {
        attempts += 1;
        return attempts === 1
          ? { status: 500, body: { code: 'INTERNAL', message: 'erro' } }
          : { status: 200, body: EMPTY };
      },
      [CREATE]: () => ({
        status: 400,
        body: { code: 'OUTSIDE_PROJECT_EXECUTION', message: 'O período está fora da execução.' },
      }),
    });
    renderSection();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível carregar o plano de trabalho.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await screen.findByText(/Pactuação original/);

    fireEvent.click(screen.getByRole('button', { name: 'Registrar aditivo, apostila ou ofício' }));
    fill('Data do documento', '2026-07-01');
    fill('Documento de origem', 'Apostila 1/2026');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    fireEvent.change(await screen.findByLabelText('Novo fim da meta 1'), {
      target: { value: '2027-03-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar versão' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O período da meta precisa ficar dentro da vigência do projeto.',
    );
    expect(screen.queryByText('O período está fora da execução.')).not.toBeInTheDocument();
  });

  describe('conferencia e matriz', () => {
    const META = {
      ...GOAL,
      id: 'meta-2',
      ordem: 2,
      numero: '2',
      metaPaiId: null,
      objetivo: 'Realizar o desfile',
      indicador: null,
      resultado: null,
    } as Goal;
    const ETAPA = {
      ...GOAL,
      id: 'etapa-21',
      ordem: 1,
      numero: '2.1',
      metaPaiId: 'meta-2',
      objetivo: 'Ensaio aberto',
      indicador: 'Ensaio realizado',
      parametroPlanejado: '1',
      unidade: 'ensaio',
      periodoInicio: '2026-03-01',
      periodoFim: '2026-03-31',
      setor: null,
      formaComprovacao: 'Fotos; Lista de presença',
      resultado: null,
    } as Goal;
    const SOLTA = {
      ...GOAL,
      numero: '1',
      metaPaiId: null,
      indicador: 'Jovens formados',
      periodoInicio: null,
      setor: { id: 's', nome: 'Pedagógico', ativo: true },
      formaComprovacao: 'Lista de presença',
      resultado: null,
    } as Goal;

    const INSTRUMENT = {
      id: 'i',
      versao: 4,
      tipo: 'TERMO_FOMENTO',
      nome: 'Escola Carnavalesca',
      codigo: 'INS 061',
      numeroInstrumento: null,
      orgaoConcedente: 'Secretaria de Cultura',
      numeroProcesso: '00150-00000001/2026-01',
      valorGlobal: '100000.00',
      dataCelebracao: '2026-01-10',
      vigenciaInicio: '2026-02-01',
      vigenciaFim: '2026-12-31',
      ativo: true,
    } as Instrument;
    const FILES = `GET /projects/${PROJECT_ID}/files`;

    function renderMatrix(
      actions?: PlanActions,
      canRegister = true,
      goals: Goal[] = [SOLTA, META, ETAPA],
    ) {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={client}>
          <Toaster>
            <ProjectPlanSection
              projectId={PROJECT_ID}
              goals={goals}
              canRegister={canRegister}
              readsManagementFiles
              instrument={INSTRUMENT}
              actions={actions}
            />
          </Toaster>
        </QueryClientProvider>,
      );
    }

    function actions(): PlanActions {
      return {
        onEditGoal: vi.fn(),
        onNewGoal: vi.fn(),
        onNewStep: vi.fn(),
        onPasteSteps: vi.fn(),
        onAttachPlan: vi.fn(),
      };
    }

    it('confere as partes e o completar leva a acao', async () => {
      await signedIn({
        [PLAN]: () => ({ status: 200, body: EMPTY }),
        [`GET /projects/${PROJECT_ID}/files`]: () => ({ status: 200, body: [] }),
      });
      const spy = actions();
      renderMatrix(spy);

      const parts = await screen.findByRole('list', { name: 'Partes do plano de trabalho' });
      expect(
        screen.getByRole('heading', { name: /Conferência do plano · 2 de 6 partes/ }),
      ).toBeInTheDocument();
      expect(within(parts).getByText('1 etapa sem equipe')).toBeInTheDocument();
      expect(within(parts).getByText('1 meta sem início ou término')).toBeInTheDocument();
      fireEvent.click(within(parts).getByRole('button', { name: 'Completar equipes' }));
      expect(spy.onEditGoal).toHaveBeenCalledWith(ETAPA);
      fireEvent.click(within(parts).getByRole('button', { name: 'Completar plano assinado' }));
      expect(spy.onAttachPlan).toHaveBeenCalled();
    });

    it('a gestao completa a identificacao ali mesmo, com o numero do instrumento em foco', async () => {
      const calls = await signedIn({
        [PLAN]: () => ({ status: 200, body: EMPTY }),
        [FILES]: () => ({ status: 200, body: [] }),
        [`PATCH /instruments/${INSTRUMENT.id}`]: () => ({
          status: 200,
          body: {
            instrumento: { ...INSTRUMENT, versao: 5, numeroInstrumento: '123/2026' },
            numeroProcessoRepetido: false,
          },
        }),
      });
      renderMatrix(actions());

      const parts = await screen.findByRole('list', { name: 'Partes do plano de trabalho' });
      fireEvent.click(within(parts).getByRole('button', { name: 'Completar identificação' }));

      const dialog = await screen.findByRole('dialog', { name: 'Editar projeto' });
      const number = within(dialog).getByLabelText('Número do instrumento');
      await waitFor(() => expect(number).toHaveFocus());
      fireEvent.change(number, { target: { value: '123/2026' } });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar projeto' }));

      expect(await screen.findByText('Projeto salvo')).toBeInTheDocument();
      const patch = calls.find((call) => call.key === `PATCH /instruments/${INSTRUMENT.id}`);
      expect(patch?.body).toMatchObject({ versao: 4, numeroInstrumento: '123/2026' });
    });

    it('o Nucleo nao completa o que e da gestao e anexa o plano assinado', async () => {
      await signedIn(
        {
          [PLAN]: () => ({ status: 200, body: EMPTY }),
          [FILES]: () => ({ status: 200, body: [] }),
        },
        'NUCLEO_PEDAGOGICO',
      );
      const spy = actions();
      renderMatrix(spy, false);

      const parts = await screen.findByRole('list', { name: 'Partes do plano de trabalho' });
      const identification = within(parts).getByText('Identificação').closest('li')!;
      expect(within(identification).queryByRole('button')).toBeNull();
      expect(within(identification).getByText('a gestão completa')).toBeInTheDocument();
      expect(within(parts).queryByRole('button', { name: 'Completar equipes' })).toBeNull();
      expect(within(parts).getAllByText('a gestão completa')).toHaveLength(3);
      fireEvent.click(within(parts).getByRole('button', { name: 'Completar plano assinado' }));
      expect(spy.onAttachPlan).toHaveBeenCalled();
    });

    it('quem le os documentos de gestao sem enviar ve quem anexa o plano', async () => {
      await signedIn(
        {
          [PLAN]: () => ({ status: 200, body: EMPTY }),
          [FILES]: () => ({ status: 200, body: [] }),
        },
        'ADMINISTRATIVO_FINANCEIRO',
      );
      renderMatrix({ ...actions(), onAttachPlan: undefined }, false);

      const parts = await screen.findByRole('list', { name: 'Partes do plano de trabalho' });
      expect(within(parts).queryByRole('button', { name: /Completar/ })).toBeNull();
      expect(within(parts).getByText('a gestão ou o Núcleo anexa')).toBeInTheDocument();
    });

    it('a matriz agrupa por meta, com as etapas e as acoes da meta', async () => {
      await signedIn({
        [PLAN]: () => ({ status: 200, body: EMPTY }),
        [`GET /projects/${PROJECT_ID}/files`]: () => ({ status: 200, body: [] }),
      });
      const spy = actions();
      renderMatrix(spy);

      const table = await screen.findByRole('table', { name: /Metas e etapas do plano/ });
      const rows = within(table).getAllByRole('row').slice(1);
      expect(rows.map((row) => row.textContent?.slice(0, 20))).toEqual([
        'Meta 1 · Formar jove',
        '1A meta não tem etap',
        'Adicionar etapaColar',
        'Meta 2 · Realizar o ',
        '2.1Ensaio abertoEnsa',
        'Adicionar etapaColar',
      ]);
      expect(rows[4]).toHaveTextContent('01/03/2026 a 31/03/2026');
      expect(rows[4]).toHaveTextContent('sem equipe');
      fireEvent.click(within(table).getByRole('button', { name: 'Editar etapa 2.1' }));
      expect(spy.onEditGoal).toHaveBeenCalledWith(ETAPA);
      fireEvent.click(within(rows[5]).getByRole('button', { name: 'Colar várias etapas' }));
      expect(spy.onPasteSteps).toHaveBeenCalledWith(META);
    });

    it('o planejado da matriz usa vírgula decimal, como o diálogo de resultado', async () => {
      await signedIn({
        [PLAN]: () => ({ status: 200, body: EMPTY }),
        [FILES]: () => ({ status: 200, body: [] }),
      });
      renderMatrix(actions(), true, [
        SOLTA,
        META,
        { ...ETAPA, parametroPlanejado: '10.5', unidade: 'encontros' },
      ]);

      const table = await screen.findByRole('table', { name: /Metas e etapas do plano/ });
      expect(within(table).getByText('10,5 encontros')).toBeInTheDocument();
    });
  });
});
