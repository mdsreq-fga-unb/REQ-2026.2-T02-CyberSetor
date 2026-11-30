import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLocalSession, signIn } from '@/auth/session';
import { AttendanceSheetView } from './attendance-sheet-view';

const PROJECT_ID = '00000000-0000-4000-8000-000000000011';
const ACTIVITY_ID = '00000000-0000-4000-8000-000000000061';

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function person(nome: string, situacao: string, telefone: string) {
  return {
    id: `inscricao-${nome}`,
    participanteId: `participante-${nome}`,
    nome,
    idade: 30,
    menor: false,
    telefone,
    email: 'pessoa@exemplo.org',
    situacao,
    posicaoEspera: situacao === 'LISTA_ESPERA' ? 1 : null,
    inscritoEm: '2026-10-28T13:00:00.000Z',
    autorizaComunicados: true,
    autorizaImagem: false,
    responsavelNome: null,
    responsavelTelefone: null,
    cancelamento: null,
    cadastroExistente: null,
    contatoEm: null,
  };
}

const ROUTES: Record<string, unknown> = {
  [`/projects/${PROJECT_ID}`]: { id: PROJECT_ID, codigo: 'P01', titulo: 'Escola Carnavalesca' },
  [`/projects/${PROJECT_ID}/activities`]: [
    {
      id: ACTIVITY_ID,
      projetoId: PROJECT_ID,
      titulo: 'Oficina de percussão',
      data: '2026-12-05',
      horaInicio: null,
      horaFim: null,
      cargaHorariaMinutos: null,
      local: 'Galpão SCS',
    },
  ],
  [`/activities/${ACTIVITY_ID}/registrations`]: {
    confirmacaoPelaEquipe: true,
    vagas: 10,
    confirmadas: 2,
    emEspera: 1,
    canceladas: 0,
    inscricoes: [
      person('Bruna Lima', 'CONFIRMADA', '61988887777'),
      person('Ana Souza', 'CONFIRMADA', '61999998888'),
      person('Caio Dias', 'LISTA_ESPERA', '61977776666'),
    ],
  },
};

async function signedIn() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const path = new URL(url).pathname.replace(/^\/v1/, '');
      if (init.method === 'POST' && path === '/auth/login') {
        return json(200, { accessToken: 't', perfil: 'NUCLEO_PEDAGOGICO', deveTrocarSenha: false });
      }
      return path in ROUTES ? json(200, ROUTES[path]) : json(404, { code: 'NOT_FOUND' });
    }),
  );
  await signIn('nucleo@instituto.org.br', 'senha-de-teste-longa');
}

describe('AttendanceSheetView', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('mostra o cabecalho da atividade e so quem tem a vaga confirmada, sem e-mail', async () => {
    await signedIn();
    const print = vi.fn();
    vi.stubGlobal('print', print);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <AttendanceSheetView projectId={PROJECT_ID} activityId={ACTIVITY_ID} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('P01 · Escola Carnavalesca')).toBeInTheDocument();
    expect(screen.getByText('Oficina de percussão')).toBeInTheDocument();
    expect(screen.getByText('05/12/2026')).toBeInTheDocument();
    expect(screen.getByText('Galpão SCS')).toBeInTheDocument();

    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Ana Souza(61) 99999-8888');
    expect(rows[2]).toHaveTextContent('Bruna Lima(61) 98888-7777');
    expect(screen.queryByText('Caio Dias')).not.toBeInTheDocument();
    expect(screen.queryByText('pessoa@exemplo.org')).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Assinatura' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Imprimir' }));
    expect(print).toHaveBeenCalledTimes(1);
  });
});
