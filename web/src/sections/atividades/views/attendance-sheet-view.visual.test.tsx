import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import { AttendanceSheetView } from './attendance-sheet-view';

const PROJECT_ID = '00000000-0000-4000-8000-000000000011';
const ACTIVITY_ID = '00000000-0000-4000-8000-000000000061';

function person(index: number, nome: string) {
  return {
    id: `inscricao-${index}`,
    participanteId: `participante-${index}`,
    nome,
    idade: 20 + index,
    menor: false,
    telefone: `6199999${String(index).padStart(4, '0')}`,
    email: null,
    situacao: 'CONFIRMADA',
    posicaoEspera: null,
    inscritoEm: `2026-10-2${index}T13:00:00.000Z`,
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
      horaInicio: '09:00',
      horaFim: '11:30',
      cargaHorariaMinutos: 150,
      local: 'Galpão SCS',
    },
  ],
  [`/activities/${ACTIVITY_ID}/registrations`]: {
    confirmacaoPelaEquipe: true,
    vagas: 10,
    confirmadas: 3,
    emEspera: 0,
    canceladas: 0,
    inscricoes: [person(1, 'Ana Souza'), person(2, 'Bruno Lima'), person(3, 'Davi Rocha')],
  },
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status });
}

describe.each([
  ['celular', 360, 800],
  ['desktop', 1280, 800],
])('folha de presenca no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.endsWith('/auth/login')) {
          return json({ accessToken: 't', perfil: 'NUCLEO_PEDAGOGICO', deveTrocarSenha: false });
        }
        const path = new URL(url).pathname.replace(/^\/v1/, '');
        return path in ROUTES ? json(ROUTES[path]) : json({ code: 'NOT_FOUND' }, 404);
      }),
    );
    await signIn('nucleo@instituto.org.br', 'senha-de-teste-longa');
  });

  afterEach(() => {
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('mostra o cabecalho e a tabela para assinar', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <AttendanceSheetView projectId={PROJECT_ID} activityId={ACTIVITY_ID} />
      </QueryClientProvider>,
    );

    await expect.element(page.getByText('Davi Rocha')).toBeVisible();
    await expect.element(page.getByRole('article')).toMatchScreenshot(`folha-presenca-${device}`);
  });
});
