import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Activity } from '@/types/atividades';
import type { Instrument } from '@/types/instrumentos';
import type { Project } from '@/types/projetos';
import { ProjectActivitiesSection } from './project-activities-section';

const INSTRUMENT = { id: 'i1', ativo: true } as Instrument;
const PROJECT = {
  id: 'p1',
  instrumentoId: 'i1',
  codigo: 'PRJ-01',
  inicio: '2026-02-01',
  fim: '2026-12-31',
} as Project;

function activity(id: string, titulo: string, data: string, horaInicio: string | null): Activity {
  return {
    id,
    versao: 1,
    projetoId: PROJECT.id,
    titulo,
    modalidade: { id: 'm1', nome: 'Oficina Formativa', ativo: true },
    responsavel: { id: 'r1', nome: 'Carlos Instrutor', ativo: true },
    data,
    horaInicio,
    horaFim: horaInicio ? '12:00' : null,
    cargaHorariaMinutos: horaInicio ? 180 : null,
    local: 'Galpão SCS',
    inscricao: null,
    metas: [],
  };
}

const ACTIVITIES = [
  activity('a1', 'Oficina de percussão', '2026-11-04', '09:00'),
  activity('a2', 'Ensaio aberto na praça', '2026-11-14', '09:00'),
  activity('a3', 'Oficina de fantasias', '2026-11-14', null),
  activity('a4', 'Reunião com as famílias dos participantes', '2026-11-30', '09:00'),
  activity('a5', 'Desfile de encerramento', '2026-12-12', '09:00'),
];

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

describe.each([
  ['celular', 360, 900],
  ['desktop', 1280, 900],
])('agenda das atividades no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T15:00:00.000Z'));
    window.localStorage.setItem('cybersetor-atividades-visao', 'AGENDA');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/auth/login')
          ? json({ accessToken: 't', perfil: 'PRESIDENCIA_GESTAO', deveTrocarSenha: false })
          : json(ACTIVITIES),
      ),
    );
    await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
  });

  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.removeItem('cybersetor-atividades-visao');
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('mes em grade no computador e lista por dia no celular', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <main className="flex flex-col gap-6 p-4 md:p-6">
          <ProjectActivitiesSection instrument={INSTRUMENT} project={PROJECT} goals={[]} />
        </main>
      </QueryClientProvider>,
    );

    // A grade do mês e a lista por dia estão no DOM; só uma aparece em cada largura.
    await expect
      .poll(() =>
        page
          .getByText('Oficina de percussão')
          .elements()
          .some((element) => element.checkVisibility()),
      )
      .toBe(true);
    await expect.element(page.getByRole('main')).toMatchScreenshot(`agenda-${device}`);
  });
});
