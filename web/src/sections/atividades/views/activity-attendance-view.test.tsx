import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  data: '2026-11-20',
  horaInicio: '09:00',
  horaFim: '12:00',
  cargaHorariaMinutos: 180,
  local: 'Galpão SCS',
  inscricao: { aberta: true, vagas: 20, inscritos: 2, emEspera: 1 },
  metas: [],
};

const person = (id: string, nome: string, situacao: RegisteredPerson['situacao']) =>
  ({ id, nome, situacao }) as RegisteredPerson;

const PEOPLE = {
  confirmacaoPelaEquipe: true,
  vagas: 20,
  confirmadas: 2,
  emEspera: 1,
  canceladas: 0,
  inscricoes: [
    person('i-ana', 'Ana Souza', 'CONFIRMADA'),
    person('i-bruno', 'Bruno Lima', 'CONFIRMADA'),
    person('i-carla', 'Carla Dias', 'LISTA_ESPERA'),
  ],
} as RegistrationList;

const EMPTY: Attendance = {
  atividadeId: ACTIVITY.id,
  data: ACTIVITY.data,
  presentes: 0,
  ausentes: 0,
  nomesVisiveis: true,
  registros: [],
};

const DONE: Attendance = {
  ...EMPTY,
  presentes: 1,
  ausentes: 1,
  registros: [
    {
      id: 'reg-ana',
      inscricaoId: 'i-ana',
      nome: 'Ana Souza',
      semInscricao: false,
      presente: true,
      marcadoEm: '2026-11-20T13:00:00.000Z',
      registradoPor: { id: 'u1', nome: 'Paula Pedagógica' },
      extemporanea: false,
      justificativa: null,
    },
    {
      id: 'reg-bruno',
      inscricaoId: 'i-bruno',
      nome: 'Bruno Lima',
      semInscricao: false,
      presente: false,
      marcadoEm: '2026-11-20T13:00:00.000Z',
      registradoPor: { id: 'u1', nome: 'Paula Pedagógica' },
      extemporanea: false,
      justificativa: null,
    },
  ],
};

type Route = (body: unknown) => { status: number; body?: unknown };

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

const ATTENDANCE = `/activities/${ACTIVITY.id}/attendance`;

async function signedInAs(perfil: string, routes: Record<string, Route>) {
  const calls: { key: string; body: unknown }[] = [];
  const all: Record<string, Route> = {
    [`GET /instruments/${INSTRUMENT.id}`]: () => ({ status: 200, body: INSTRUMENT }),
    [`GET /instruments/${INSTRUMENT.id}/projects`]: () => ({ status: 200, body: [PROJECT] }),
    [`GET /projects/${PROJECT.id}`]: () => ({ status: 200, body: PROJECT }),
    [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [ACTIVITY] }),
    ...routes,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const key = `${init.method ?? 'GET'} ${new URL(url).pathname.replace(/^\/v1/, '')}`;
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ key, body });
      if (key === 'POST /auth/login') {
        return json(200, { accessToken: 't', perfil, deveTrocarSenha: false });
      }
      const route = all[key];
      if (!route) return json(404, { code: 'NOT_FOUND', message: key });
      const result = route(body);
      return json(result.status, result.body);
    }),
  );
  await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
  return calls;
}

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ActivityAttendanceView
        instrumentId={INSTRUMENT.id}
        projectId={PROJECT.id}
        activityId={ACTIVITY.id}
      />
    </QueryClientProvider>,
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('chamada da atividade', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function today(iso: string) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(iso));
  }

  it('no dia, o Nucleo marca os confirmados, inclui quem veio sem inscricao e salva o lote', async () => {
    today('2026-11-20T15:00:00.000Z');
    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
      [`PUT ${ATTENDANCE}`]: () => ({ status: 200, body: { ...DONE, presentes: 2, ausentes: 1 } }),
    });
    renderView();

    expect(
      await screen.findByRole('heading', { name: 'Chamada: Oficina de percussão' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Ainda sem chamada no sistema.')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Pessoas da chamada' });
    expect(
      within(list)
        .getAllByRole('checkbox')
        .map((box) => box.closest('label')?.textContent),
    ).toEqual(['Ana Souza', 'Bruno Lima']);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ana Souza' }));
    fireEvent.change(screen.getByLabelText('Quem veio sem inscrição'), {
      target: { value: 'Diego Avulso' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Incluir' }));
    expect(screen.getByText('2 de 3 presentes')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Justificativa/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Salvar chamada' }));

    await waitFor(() => expect(calls.some((call) => call.key === `PUT ${ATTENDANCE}`)).toBe(true));
    const body = calls.find((call) => call.key === `PUT ${ATTENDANCE}`)?.body as {
      registros: { id: string; inscricaoId?: string; nomeAvulso?: string; presente: boolean }[];
      justificativa?: string;
    };
    expect(body.justificativa).toBeUndefined();
    expect(
      body.registros.map(({ inscricaoId, nomeAvulso, presente }) => ({
        inscricaoId,
        nomeAvulso,
        presente,
      })),
    ).toEqual([
      { inscricaoId: 'i-ana', nomeAvulso: undefined, presente: true },
      { inscricaoId: 'i-bruno', nomeAvulso: undefined, presente: false },
      { inscricaoId: undefined, nomeAvulso: 'Diego Avulso', presente: true },
    ]);
    for (const registro of body.registros) expect(registro.id).toMatch(UUID);
    expect(new Set(body.registros.map((registro) => registro.id)).size).toBe(3);
    expect(await screen.findByRole('heading', { name: 'Chamada registrada' })).toBeInTheDocument();
  });

  it('a primeira chamada sem nenhuma marcacao e recusada, e com uma marcacao o mesmo botao grava', async () => {
    today('2026-11-20T15:00:00.000Z');
    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
      [`PUT ${ATTENDANCE}`]: () => ({ status: 200, body: { ...DONE, presentes: 0, ausentes: 2 } }),
    });
    renderView();

    const save = await screen.findByRole('button', { name: 'Salvar chamada' });
    fireEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent('Marque quem veio antes de salvar.');
    expect(calls.some((call) => call.key === `PUT ${ATTENDANCE}`)).toBe(false);

    fireEvent.click(screen.getByRole('checkbox', { name: 'Ana Souza' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ana Souza' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar chamada' }));
    await waitFor(() => expect(calls.some((call) => call.key === `PUT ${ATTENDANCE}`)).toBe(true));
    const body = calls.find((call) => call.key === `PUT ${ATTENDANCE}`)?.body as {
      registros: { inscricaoId?: string; presente: boolean }[];
    };
    expect(body.registros.map((r) => [r.inscricaoId, r.presente])).toEqual([
      ['i-ana', false],
      ['i-bruno', false],
    ]);
  });

  it('o aviso de marcar quem veio sai quando alguem e marcado', async () => {
    today('2026-11-20T15:00:00.000Z');
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
    });
    renderView();

    for (const [mark, who] of [
      [() => fireEvent.click(screen.getByRole('checkbox', { name: 'Ana Souza' })), 'Ana Souza'],
      [() => fireEvent.click(screen.getByRole('button', { name: 'Marcar todos' })), 'Bruno Lima'],
      [
        () => {
          fireEvent.change(screen.getByLabelText('Quem veio sem inscrição'), {
            target: { value: 'Diego Avulso' },
          });
          fireEvent.click(screen.getByRole('button', { name: 'Incluir' }));
        },
        'Diego Avulso',
      ],
    ] as const) {
      fireEvent.click(await screen.findByRole('button', { name: 'Salvar chamada' }));
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Marque quem veio antes de salvar.',
      );
      mark();
      expect(screen.getByRole('checkbox', { name: new RegExp(who) })).toBeChecked();
      expect(screen.queryByText('Marque quem veio antes de salvar.')).not.toBeInTheDocument();
      cleanup();
      renderView();
    }
  });

  it('depois do dia, a correcao pede justificativa e reaproveita o id guardado', async () => {
    today('2026-11-22T15:00:00.000Z');
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: DONE }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
      [`PUT ${ATTENDANCE}`]: () => ({ status: 200, body: { ...DONE, presentes: 2, ausentes: 0 } }),
    });
    renderView();

    const summary = await screen.findByRole('region', { name: 'Chamada registrada' });
    expect(summary).toHaveTextContent('1 de 2 presentes');
    expect(summary).toHaveTextContent('registrada por Paula Pedagógica em 20/11');
    expect(
      within(screen.getByRole('list', { name: 'Pessoas da chamada' }))
        .getAllByRole('checkbox')
        .map((box) => box.closest('label')?.textContent),
    ).toEqual(['Ana Souza', 'Bruno Lima']);
    expect(calls.some((call) => call.key.endsWith('/registrations'))).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Nada mudou na chamada.');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Bruno Lima' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));
    expect(
      screen.getByLabelText('Justificativa: a chamada é de 20/11/2026'),
    ).toHaveAccessibleDescription('Escreva por que a chamada não foi registrada no dia.');
    expect(calls.some((call) => call.key === `PUT ${ATTENDANCE}`)).toBe(false);

    fireEvent.change(screen.getByLabelText('Justificativa: a chamada é de 20/11/2026'), {
      target: { value: 'Sem conexão no galpão no dia.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar correção' }));

    await waitFor(() =>
      expect(calls.find((call) => call.key === `PUT ${ATTENDANCE}`)?.body).toMatchObject({
        registros: [{ id: 'reg-bruno', inscricaoId: 'i-bruno', presente: true }],
        justificativa: 'Sem conexão no galpão no dia.',
      }),
    );
  });

  it('o perfil sem os nomes ve so os totais, sem a lista', async () => {
    today('2026-11-22T15:00:00.000Z');
    await signedInAs('ADMINISTRATIVO_FINANCEIRO', {
      [`GET ${ATTENDANCE}`]: () => ({
        status: 200,
        body: { ...DONE, nomesVisiveis: false, registros: [] },
      }),
    });
    renderView();

    expect(await screen.findByRole('region', { name: 'Chamada registrada' })).toHaveTextContent(
      '1 de 2 presentes',
    );
    expect(screen.getByText(/vê só os totais da chamada/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Pessoas da chamada' })).not.toBeInTheDocument();
    expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument();
  });

  it('projeto de outro instrumento do endereco nao abre', async () => {
    today('2026-11-20T15:00:00.000Z');
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT.id}`]: () => ({
        status: 200,
        body: { ...PROJECT, instrumentoId: 'outro-instrumento' },
      }),
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
    });
    renderView();

    expect(await screen.findByText('Projeto não encontrado.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar chamada' })).not.toBeInTheDocument();
  });

  it('sem os dados do projeto, quem registra e avisado em vez de perder a chamada', async () => {
    today('2026-11-20T15:00:00.000Z');
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /instruments/${INSTRUMENT.id}`]: () => ({
        status: 500,
        body: { code: 'INTERNAL_ERROR', message: 'Erro interno.' },
      }),
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
    });
    renderView();

    expect(
      await screen.findByRole('heading', { name: 'Chamada: Oficina de percussão' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(
        'Não foi possível carregar os dados do projeto: a chamada fica só para consulta. Recarregue a página.',
      ),
    ).toBeInTheDocument();
  });

  it('antes do dia, a chamada ainda nao abre', async () => {
    today('2026-11-18T15:00:00.000Z');
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
    });
    renderView();

    expect(
      await screen.findByText('A chamada abre no dia da atividade, 20/11/2026.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Salvar chamada' })).not.toBeInTheDocument();
  });

  it('antes do dia, quem so consulta nao recebe o texto de quem registra', async () => {
    today('2026-11-18T15:00:00.000Z');
    await signedInAs('ADMINISTRATIVO_FINANCEIRO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
    });
    renderView();

    expect(await screen.findByText('Ainda sem chamada no sistema.')).toBeInTheDocument();
    expect(screen.queryByText(/A chamada abre no dia da atividade/)).not.toBeInTheDocument();
  });

  it('a recusa da chamada aparece em texto fixo, sem a mensagem da API', async () => {
    today('2026-11-20T15:00:00.000Z');
    const answers = [
      { status: 400, body: { code: 'MARKED_IN_FUTURE', message: 'Texto da API sobre o relógio' } },
      { status: 409, body: { code: 'CODIGO_NOVO', message: 'Mensagem crua da API' } },
    ];
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
      [`PUT ${ATTENDANCE}`]: () => answers.shift() ?? { status: 500 },
    });
    renderView();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Ana Souza' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar chamada' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A hora do aparelho está adiantada. Acerte o relógio do aparelho e salve de novo.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Salvar chamada' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Não foi possível salvar a chamada. Tente de novo.',
      ),
    );
    expect(screen.queryByText(/Texto da API|Mensagem crua/)).not.toBeInTheDocument();
  });

  it('chamada mudada em outro aparelho recarrega a lista e os inscritos', async () => {
    today('2026-11-20T15:00:00.000Z');
    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
      [`PUT ${ATTENDANCE}`]: () => ({
        status: 409,
        body: { code: 'ATTENDANCE_ID_CONFLICT', message: 'Mensagem crua da API' },
      }),
    });
    renderView();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Ana Souza' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar chamada' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A chamada mudou em outro aparelho. Ela foi recarregada: confira e salve de novo.',
    );
    await waitFor(() =>
      expect(calls.filter((call) => call.key === `GET ${ATTENDANCE}`)).toHaveLength(2),
    );
    expect(
      calls.filter((call) => call.key === `GET /activities/${ACTIVITY.id}/registrations`),
    ).toHaveLength(2);
  });

  it('depois do dia, a justificativa recusada pelo servidor aparece no campo', async () => {
    today('2026-11-22T15:00:00.000Z');
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
      [`PUT ${ATTENDANCE}`]: () => ({
        status: 400,
        body: { code: 'JUSTIFICATION_REQUIRED', message: 'Mensagem crua da API' },
      }),
    });
    renderView();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Ana Souza' }));
    fireEvent.change(screen.getByLabelText('Justificativa: a chamada é de 20/11/2026'), {
      target: { value: 'Sem conexão no galpão no dia.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar chamada' }));

    await waitFor(() =>
      expect(
        screen.getByLabelText('Justificativa: a chamada é de 20/11/2026'),
      ).toHaveAccessibleDescription('Escreva por que a chamada não foi registrada no dia.'),
    );
    expect(calls.some((call) => call.key === `PUT ${ATTENDANCE}`)).toBe(true);
    expect(screen.queryByText('Mensagem crua da API')).not.toBeInTheDocument();
  });

  it('no dia, se o servidor ja pede justificativa, a tela pede para recarregar', async () => {
    today('2026-11-20T15:00:00.000Z');
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET ${ATTENDANCE}`]: () => ({ status: 200, body: EMPTY }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
      [`PUT ${ATTENDANCE}`]: () => ({
        status: 400,
        body: { code: 'JUSTIFICATION_REQUIRED', message: 'Mensagem crua da API' },
      }),
    });
    renderView();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Ana Souza' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar chamada' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O dia da atividade já passou. Recarregue a página e justifique a chamada.',
    );
    expect(screen.queryByText('Mensagem crua da API')).not.toBeInTheDocument();
  });
});
