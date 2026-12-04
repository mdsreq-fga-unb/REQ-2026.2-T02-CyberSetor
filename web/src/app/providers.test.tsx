import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { clearLocalSession, refreshSession, signIn, signOut } from '@/auth/session';
import { toast } from '@/components/ui/toast';
import { ActivityAttendanceView } from '@/sections/atividades/views/activity-attendance-view';
import type { Activity } from '@/types/atividades';
import type { Attendance } from '@/types/chamada';
import type { Instrument } from '@/types/instrumentos';
import type { Project } from '@/types/projetos';
import { Providers } from './providers';

const INSTRUMENT = { id: 'inst-1', tipo: 'PARCERIA', ativo: true } as Instrument;
const PROJECT = { id: 'proj-1', instrumentoId: INSTRUMENT.id, titulo: 'Escola' } as Project;
const ACTIVITY = {
  id: 'ativ-1',
  projetoId: PROJECT.id,
  titulo: 'Oficina de percussão',
  data: '2026-11-20',
  horaInicio: '09:00',
  horaFim: '12:00',
  local: 'Galpão SCS',
  inscricao: null,
  metas: [],
} as unknown as Activity;

const WITH_NAMES: Attendance = {
  atividadeId: ACTIVITY.id,
  data: ACTIVITY.data,
  presentes: 1,
  ausentes: 0,
  nomesVisiveis: true,
  registros: [
    {
      id: 'reg-ana',
      inscricaoId: null,
      nome: 'Ana Souza',
      semInscricao: true,
      presente: true,
      marcadoEm: '2026-11-20T13:00:00.000Z',
      registradoPor: { id: 'u1', nome: 'Paula Pedagógica' },
      extemporanea: false,
      justificativa: null,
    },
  ],
};

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

let perfil = 'PRESIDENCIA_GESTAO';
let conta = 'u-gestao';
let renovacoes = 0;
let chamadas = 0;

function token(sub: string): string {
  const payload = btoa(JSON.stringify({ sub, sid: `s-${renovacoes}` }))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `cabecalho.${payload}.assinatura`;
}

function stubApi() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const key = `${init.method ?? 'GET'} ${new URL(url).pathname.replace(/^\/v1/, '')}`;
      if (key === 'POST /auth/login') {
        return json(200, { accessToken: perfil, perfil, deveTrocarSenha: false });
      }
      if (key === 'POST /auth/logout') return json(204);
      if (key === 'POST /auth/refresh') {
        renovacoes += 1;
        return json(200, { accessToken: token(conta), perfil, deveTrocarSenha: false });
      }
      if (key === `GET /instruments/${INSTRUMENT.id}`) return json(200, INSTRUMENT);
      if (key === `GET /instruments/${INSTRUMENT.id}/projects`) return json(200, [PROJECT]);
      if (key === `GET /projects/${PROJECT.id}`) return json(200, PROJECT);
      if (key === `GET /projects/${PROJECT.id}/activities`) return json(200, [ACTIVITY]);
      if (key === `GET /activities/${ACTIVITY.id}/attendance`) {
        chamadas += 1;
        return json(
          200,
          perfil === 'PRESIDENCIA_GESTAO'
            ? WITH_NAMES
            : { ...WITH_NAMES, nomesVisiveis: false, registros: [] },
        );
      }
      return json(404, { code: 'NOT_FOUND', message: key });
    }),
  );
}

const view = (
  <ActivityAttendanceView
    instrumentId={INSTRUMENT.id}
    projectId={PROJECT.id}
    activityId={ACTIVITY.id}
  />
);

describe('cache das consultas entre contas', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('a conta que entra depois na mesma aba nao ve os nomes que a anterior viu', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-22T15:00:00.000Z'));
    stubApi();
    perfil = 'PRESIDENCIA_GESTAO';
    await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
    const { rerender } = render(<Providers>{view}</Providers>);
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();

    rerender(<Providers>{null}</Providers>);
    await signOut();
    perfil = 'ADMINISTRATIVO_FINANCEIRO';
    await signIn('financeiro@instituto.org.br', 'senha-de-teste-longa');
    rerender(<Providers>{view}</Providers>);

    expect(await screen.findByText(/vê só os totais da chamada/)).toBeInTheDocument();
    expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument();
  });

  it('a conta trocada em outra aba nao ve, ao renovar, os nomes que a anterior viu', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-22T15:00:00.000Z'));
    stubApi();
    perfil = 'PRESIDENCIA_GESTAO';
    conta = 'u-gestao';
    await refreshSession();
    render(<Providers>{view}</Providers>);
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();

    perfil = 'ADMINISTRATIVO_FINANCEIRO';
    conta = 'u-financeiro';
    await act(async () => {
      await refreshSession();
    });

    expect(await screen.findByText(/vê só os totais da chamada/)).toBeInTheDocument();
    expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument();
  });

  it('renovar a mesma conta guarda o que ja foi lido', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-22T15:00:00.000Z'));
    stubApi();
    perfil = 'PRESIDENCIA_GESTAO';
    conta = 'u-gestao';
    await refreshSession();
    render(<Providers>{view}</Providers>);
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    const lidas = chamadas;

    await act(async () => {
      await refreshSession();
    });

    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(chamadas).toBe(lidas);
  });

  it('ao sair, os avisos com nome de pessoa somem', async () => {
    stubApi();
    perfil = 'PRESIDENCIA_GESTAO';
    await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
    render(<Providers>{null}</Providers>);
    act(() => {
      toast.add({ type: 'success', title: 'Vaga de Ana Souza confirmada' });
    });
    expect(await screen.findByText('Vaga de Ana Souza confirmada')).toBeInTheDocument();

    await act(async () => {
      await signOut();
    });

    await waitFor(() =>
      expect(screen.queryByText('Vaga de Ana Souza confirmada')).not.toBeInTheDocument(),
    );
  });
});
