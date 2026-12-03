import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Instrument } from '@/types/instrumentos';
import type { Goal } from '@/types/metas';
import { ProjectPlanSection } from './project-plan-section';

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

const PROJECT_ID = '00000000-0000-4000-8000-000000000010';
const TEAM = { id: 's1', nome: 'Pedagógico', ativo: true };

const BASE = {
  versao: 1,
  projetoId: PROJECT_ID,
  origem: 'PROJETO',
  descricao: '',
  modalidadeAfericao: 'QUANTITATIVA',
  frequenciaApuracao: null,
  resultadoEsperado: null,
  requisitos: [],
  rascunho: false,
  camposFaltantes: [],
  responsavel: null,
  comprovacoes: 0,
  situacao: 'EM_ANDAMENTO',
  alertaPrazo: null,
  resultado: null,
} as const;

function goal(id: string, fields: Partial<Goal>): Goal {
  return { ...BASE, id, ...fields } as Goal;
}

const GOALS: Goal[] = [
  goal('m1', {
    ordem: 1,
    numero: '1',
    metaPaiId: null,
    objetivo: 'Gerir o projeto e contratar a equipe',
    indicador: 'Equipe contratada',
    parametroPlanejado: '6',
    unidade: 'pessoas',
    periodoInicio: '2026-02-01',
    periodoFim: '2026-03-31',
    setor: { id: 's2', nome: 'Administrativo-financeiro', ativo: true },
    formaComprovacao: 'Contratos; Relatório mensal',
  }),
  goal('m2', {
    ordem: 2,
    numero: '2',
    metaPaiId: null,
    objetivo: 'Formar 60 jovens em percussão e adereços',
    indicador: null,
    parametroPlanejado: null,
    unidade: null,
    periodoInicio: null,
    periodoFim: null,
    setor: null,
    formaComprovacao: null,
  }),
  goal('e21', {
    ordem: 1,
    numero: '2.1',
    metaPaiId: 'm2',
    objetivo: 'Oficinas de percussão',
    indicador: 'Jovens com frequência mínima',
    parametroPlanejado: '30',
    unidade: 'jovens',
    periodoInicio: '2026-03-01',
    periodoFim: '2026-11-30',
    setor: TEAM,
    formaComprovacao: 'Lista de presença; Fotos e lista de presença de cada ensaio realizado',
  }),
  goal('e22', {
    ordem: 2,
    numero: '2.2',
    metaPaiId: 'm2',
    objetivo: 'Oficinas de adereços',
    indicador: null,
    parametroPlanejado: null,
    unidade: null,
    periodoInicio: '2026-03-01',
    periodoFim: null,
    setor: null,
    formaComprovacao: null,
  }),
];

const INSTRUMENT = {
  id: 'i',
  versao: 1,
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

describe.each([
  ['celular', 360, 2200],
  ['desktop', 1280, 1100],
])('plano de trabalho no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/auth/login')
          ? json({ accessToken: 't', perfil: 'PRESIDENCIA_GESTAO', deveTrocarSenha: false })
          : url.includes('/files')
            ? json([])
            : json({ versoes: [], repactuadas: [], foraDaVigencia: [] }),
      ),
    );
    await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
  });

  afterEach(() => {
    clearLocalSession();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('conferencia das partes e matriz por meta e etapa', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const noop = () => {};
    const screen = await render(
      <QueryClientProvider client={client}>
        <div data-testid="frame" className="flex flex-col gap-6 bg-background p-4 text-foreground">
          <ProjectPlanSection
            projectId={PROJECT_ID}
            goals={GOALS}
            canRegister
            readsManagementFiles
            instrument={INSTRUMENT}
            actions={{
              onEditGoal: noop,
              onNewGoal: noop,
              onNewStep: noop,
              onPasteSteps: noop,
              onAttachPlan: noop,
            }}
          />
        </div>
      </QueryClientProvider>,
    );

    await expect.element(screen.getByText('Conferência do plano · 0 de 6 partes')).toBeVisible();
    const frame = screen.getByTestId('frame').element();
    expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
    await expect.element(screen.getByTestId('frame')).toMatchScreenshot(`plano-matriz-${device}`);
  });
});
