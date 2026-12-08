import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Activity } from '@/types/atividades';
import type { Attendance } from '@/types/chamada';
import type { RegisteredPerson, RegistrationList } from '@/types/inscricoes';
import type { Instrument } from '@/types/instrumentos';
import type { Project } from '@/types/projetos';
import { ActivityAttendanceView } from './activity-attendance-view';

const INSTRUMENT = {
  id: '00000000-0000-4000-8000-000000000001',
  tipo: 'PARCERIA',
  orgaoConcedente: 'Ministério da Cultura',
  nome: null,
  ativo: true,
} as Instrument;

const PROJECT = {
  id: '00000000-0000-4000-8000-000000000010',
  instrumentoId: INSTRUMENT.id,
  codigo: 'PRJ-01',
  titulo: 'Escola Carnavalesca',
  inicio: '2026-02-01',
  fim: '2026-12-31',
} as Project;

const ACTIVITY: Activity = {
  id: '00000000-0000-4000-8000-000000000061',
  versao: 1,
  projetoId: PROJECT.id,
  titulo: 'Oficina de percussão',
  modalidade: { id: 'm1', nome: 'Oficina Formativa', ativo: true },
  responsavel: { id: 'r1', nome: 'Carlos Instrutor', ativo: true },
  data: '2026-11-30',
  horaInicio: '09:00',
  horaFim: '12:00',
  cargaHorariaMinutos: 180,
  local: 'Galpão SCS',
  inscricao: { aberta: true, vagas: 20, inscritos: 4, emEspera: 0 },
  metas: [],
};

const NAMES = ['Ana Souza', 'Bruno Lima', 'Carla Dias', 'Diego Rocha'];

const PEOPLE = {
  confirmacaoPelaEquipe: true,
  vagas: 20,
  confirmadas: NAMES.length,
  emEspera: 0,
  canceladas: 0,
  inscricoes: NAMES.map((nome, index) => ({
    id: `i${index}`,
    nome,
    situacao: 'CONFIRMADA',
  })) as RegisteredPerson[],
} as RegistrationList;

const ATTENDANCE: Attendance = {
  atividadeId: ACTIVITY.id,
  data: ACTIVITY.data,
  presentes: 2,
  ausentes: 1,
  nomesVisiveis: true,
  registros: [
    ...NAMES.slice(0, 3).map((nome, index) => ({
      id: `r${index}`,
      inscricaoId: `i${index}`,
      nome,
      semInscricao: false,
      presente: index < 2,
      marcadoEm: '2026-11-30T13:00:00.000Z',
      registradoPor: { id: 'u1', nome: 'Paula Pedagógica' },
      extemporanea: false,
      justificativa: null,
    })),
  ],
};

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

function routeOf(path: string, perfil: string): unknown {
  if (path.endsWith('/auth/login')) return { accessToken: 't', perfil, deveTrocarSenha: false };
  if (path.endsWith(`/instruments/${INSTRUMENT.id}`)) return INSTRUMENT;
  if (path.endsWith(`/instruments/${INSTRUMENT.id}/projects`)) return [PROJECT];
  if (path.endsWith(`/projects/${PROJECT.id}`)) return PROJECT;
  if (path.endsWith('/activities')) return [ACTIVITY];
  if (path.endsWith('/attendance')) return ATTENDANCE;
  if (path.endsWith('/registrations')) return PEOPLE;
  return {};
}

describe.each([
  ['celular', 360, 1000],
  ['desktop', 1280, 900],
])('chamada da atividade no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T15:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('lista para marcar, com a chamada ja registrada', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => json(routeOf(new URL(url).pathname, 'NUCLEO_PEDAGOGICO'))),
    );
    await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <main className="flex flex-col gap-6 p-4 md:p-6">
          <ActivityAttendanceView
            instrumentId={INSTRUMENT.id}
            projectId={PROJECT.id}
            activityId={ACTIVITY.id}
          />
        </main>
      </QueryClientProvider>,
    );

    await expect.element(page.getByText('Diego Rocha')).toBeVisible();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`chamada-${device}`);
  });
});
