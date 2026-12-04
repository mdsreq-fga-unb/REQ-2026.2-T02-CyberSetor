import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Activity } from '@/types/atividades';
import type { PublicForm } from '@/types/inscricao-publica';
import type { Registration, RegistrationList } from '@/types/inscricoes';
import type { Instrument } from '@/types/instrumentos';
import type { Project } from '@/types/projetos';
import { ActivityRegistrationView } from './activity-registration-view';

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
  data: '2026-12-10',
  horaInicio: '09:00',
  horaFim: '12:00',
  cargaHorariaMinutos: 180,
  local: 'Galpão SCS',
  inscricao: null,
  metas: [],
};

const OPEN = { ...ACTIVITY, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 1 } };

const REGISTRATION: Registration = {
  atividadeId: ACTIVITY.id,
  versao: 3,
  aberta: true,
  vagas: 2,
  camposMinimos: ['NOME', 'TELEFONE', 'DATA_NASCIMENTO', 'CONSENTIMENTOS'],
  camposAdicionais: ['EMAIL'],
  campoDuplicidade: 'EMAIL',
  confirmacaoPelaEquipe: true,
  listaEspera: true,
  promocaoAutomatica: true,
  termoCompromisso: null,
  apresentacao: 'Traga uma garrafa de água.',
  prazoInscricao: null,
  prazoHora: null,
  contatoWhatsapp: null,
  codigoPublico: 'codigoA01',
  linkPublico: '/inscrever/codigoA01',
};

const PUBLISHED: PublicForm = {
  atividade: {
    titulo: ACTIVITY.titulo,
    data: ACTIVITY.data,
    horaInicio: ACTIVITY.horaInicio,
    horaFim: ACTIVITY.horaFim,
    cargaHorariaMinutos: ACTIVITY.cargaHorariaMinutos,
    local: ACTIVITY.local,
  },
  aberta: true,
  camposMinimos: REGISTRATION.camposMinimos,
  camposAdicionais: ['EMAIL'],
  aviso: { versao: 'v1', texto: 'O Instituto usa os dados só para a inscrição.' },
  termo: null,
  apresentacao: 'Traga uma garrafa de água.',
  prazoInscricao: null,
  prazoHora: null,
  contatoWhatsapp: null,
};

const PEOPLE: RegistrationList = {
  confirmacaoPelaEquipe: true,
  vagas: 2,
  confirmadas: 1,
  emEspera: 1,
  canceladas: 0,
  inscricoes: [
    {
      id: 'i1',
      participanteId: 'p1',
      nome: 'Ana Souza',
      idade: 30,
      menor: false,
      telefone: '61999998888',
      email: null,
      situacao: 'CONFIRMADA',
      posicaoEspera: null,
      inscritoEm: '2026-11-20T13:00:00.000Z',
      autorizaComunicados: true,
      autorizaImagem: false,
      comunicadosRevogacao: null,
      imagemRevogacao: null,
      responsavelNome: null,
      responsavelTelefone: null,
      cancelamento: null,
      cadastroExistente: null,
      contatoEm: null,
    },
  ],
};

type Route = (body: unknown) => { status: number; body?: unknown };

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

async function signedInAs(perfil: string, activity: Activity, routes: Record<string, Route> = {}) {
  const calls: { key: string; body: unknown }[] = [];
  const all: Record<string, Route> = {
    [`GET /instruments/${INSTRUMENT.id}`]: () => ({ status: 200, body: INSTRUMENT }),
    [`GET /instruments/${INSTRUMENT.id}/projects`]: () => ({ status: 200, body: [PROJECT] }),
    [`GET /projects/${PROJECT.id}`]: () => ({ status: 200, body: PROJECT }),
    [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [activity] }),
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

function renderView(activityId = ACTIVITY.id, staleTime = 0) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime } } });
  render(
    <QueryClientProvider client={client}>
      <ActivityRegistrationView
        instrumentId={INSTRUMENT.id}
        projectId={PROJECT.id}
        activityId={activityId}
      />
    </QueryClientProvider>,
  );
}

describe('ActivityRegistrationView', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
    delete (Element.prototype as Partial<Element>).scrollIntoView;
    focusManager.setFocused(undefined);
  });

  it('abre a inscricao pela aba Configurar, com a previa acompanhando o que se digita', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', ACTIVITY, {
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({
        status: 404,
        body: { code: 'REGISTRATION_NOT_OPENED', message: 'Inscrição não aberta.' },
      }),
      [`POST /activities/${ACTIVITY.id}/registration`]: () => ({
        status: 201,
        body: REGISTRATION,
      }),
    });
    renderView();

    expect(await screen.findByRole('heading', { name: ACTIVITY.titulo })).toBeInTheDocument();
    expect(screen.getByText('Inscrição não aberta')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Configurar inscrição' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const preview = screen.getByRole('region', { name: /Prévia da página pública/ });
    expect(within(preview).getByText(/Aqui aparece o aviso sobre o uso dos dados/)).toBeVisible();

    fireEvent.change(await screen.findByLabelText('Texto de apresentação'), {
      target: { value: 'Traga uma garrafa de água.' },
    });
    expect(await within(preview).findByText('Traga uma garrafa de água.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Abrir inscrição' }));
    expect(
      await screen.findByRole('heading', { name: 'Divulgar inscrição da atividade' }),
    ).toBeInTheDocument();
    expect(calls.find((call) => call.key.startsWith('POST /activities'))?.body).toMatchObject({
      vagas: 30,
      apresentacao: 'Traga uma garrafa de água.',
    });
  });

  it('o Esc no Divulgar que abre ao salvar devolve o foco ao botao de salvar', async () => {
    let activity: Activity = ACTIVITY;
    await signedInAs('PRESIDENCIA_GESTAO', ACTIVITY, {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [activity] }),
      [`GET /activities/${ACTIVITY.id}/registration`]: () =>
        activity.inscricao
          ? { status: 200, body: REGISTRATION }
          : {
              status: 404,
              body: { code: 'REGISTRATION_NOT_OPENED', message: 'Inscrição não aberta.' },
            },
      [`POST /activities/${ACTIVITY.id}/registration`]: () => {
        activity = {
          ...ACTIVITY,
          inscricao: { aberta: true, vagas: 30, inscritos: 0, emEspera: 0 },
        };
        return { status: 201, body: REGISTRATION };
      },
    });
    Element.prototype.scrollIntoView = vi.fn();
    renderView();
    const save = await screen.findByRole('button', { name: 'Abrir inscrição' });
    save.focus();
    fireEvent.click(save);

    const share = await screen.findByRole('dialog', { name: 'Divulgar inscrição da atividade' });
    fireEvent.keyDown(share, { key: 'Escape' });

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Divulgar inscrição da atividade' }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(save).toHaveFocus());
    expect(save).toHaveTextContent('Salvar alterações');
    expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toEqual([save]);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
  });

  it('reaberta pelo cabecalho, o formulario mostra a inscricao aberta e salva sem encerrar de novo', async () => {
    let registration: Registration = { ...REGISTRATION, aberta: false };
    let activity: Activity = { ...OPEN, inscricao: { ...OPEN.inscricao, aberta: false } };
    const calls = await signedInAs('PRESIDENCIA_GESTAO', activity, {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [activity] }),
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({ status: 200, body: registration }),
      [`PATCH /activities/${ACTIVITY.id}/registration`]: (body) => {
        registration = { ...registration, ...(body as object), versao: registration.versao + 1 };
        activity = {
          ...activity,
          inscricao: { ...activity.inscricao!, aberta: registration.aberta },
        };
        return { status: 200, body: registration };
      },
    });
    renderView();
    const situation = await screen.findByRole('switch', { name: /Situação da inscrição/ });
    expect(situation).not.toBeChecked();
    fireEvent.change(screen.getByLabelText(/Número de vagas/), { target: { value: '3' } });

    fireEvent.click(screen.getByRole('button', { name: 'Reabrir inscrições' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Reabrir inscrições' });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Reabrir inscrições' }));
    expect(await screen.findByRole('button', { name: 'Encerrar inscrições' })).toBeInTheDocument();

    await waitFor(() => expect(situation).toBeChecked());
    expect(situation).toHaveTextContent('Aberta');
    expect(screen.getByLabelText(/Número de vagas/)).toHaveValue(3);
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => expect(registration.versao).toBe(REGISTRATION.versao + 2));
    const patches = calls.filter((call) => call.key.startsWith('PATCH /activities'));
    expect(patches.map((call) => call.body)).toEqual([
      expect.objectContaining({ versao: REGISTRATION.versao, aberta: true }),
      expect.objectContaining({ versao: REGISTRATION.versao + 1, aberta: true, vagas: 3 }),
    ]);
    expect(registration.aberta).toBe(true);
  });

  async function editWhileSomeoneElseSavesVagas(typed: string) {
    let registration: Registration = { ...REGISTRATION };
    const calls = await signedInAs('PRESIDENCIA_GESTAO', OPEN, {
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({ status: 200, body: registration }),
      [`PATCH /activities/${ACTIVITY.id}/registration`]: (body) => {
        if ((body as Registration).versao !== registration.versao) {
          return {
            status: 409,
            body: { code: 'VERSION_CONFLICT', message: 'Versão desatualizada' },
          };
        }
        registration = { ...registration, ...(body as object), versao: registration.versao + 1 };
        return { status: 200, body: registration };
      },
    });
    renderView();
    const vagas = await screen.findByLabelText(/Número de vagas/);
    await waitFor(() => expect(vagas).toHaveValue(2));
    fireEvent.change(vagas, { target: { value: typed } });

    registration = { ...registration, vagas: 5, versao: registration.versao + 1 };
    const reads = () => calls.filter((call) => call.key.startsWith('GET /activities')).length;
    const before = reads();
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await waitFor(() => expect(reads()).toBeGreaterThan(before));
    await act(async () => {});
    expect(vagas).toHaveValue(Number(typed));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    return { calls, saved: () => registration };
  }

  it('com as vagas mudadas por outra pessoa enquanto eram editadas, salvar avisa do conflito em vez de gravar por cima', async () => {
    const { saved } = await editWhileSomeoneElseSavesVagas('3');

    expect(await screen.findByText(/Outra pessoa alterou esta configuração/)).toBeInTheDocument();
    expect(saved().vagas).toBe(5);
    expect(screen.getByLabelText(/Número de vagas/)).toHaveValue(5);
  });

  // Com o tempo de cache do app, voltar à aba de Inscritos só busca a lista de novo se ela foi
  // marcada como velha.
  it('depois do aviso de conflito, o selo e o total de inscritos mostram as vagas da outra pessoa', async () => {
    let registration: Registration = { ...REGISTRATION };
    let activity: Activity = OPEN;
    let people: RegistrationList = PEOPLE;
    await signedInAs('PRESIDENCIA_GESTAO', activity, {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [activity] }),
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({ status: 200, body: registration }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: people }),
      [`PATCH /activities/${ACTIVITY.id}/registration`]: () => ({
        status: 409,
        body: { code: 'VERSION_CONFLICT', message: 'Versão desatualizada' },
      }),
    });
    window.history.replaceState(null, '', '/#inscritos');
    renderView(ACTIVITY.id, 30_000);
    expect(await screen.findByText('Confirmadas 1 de 2 · Aguardando 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Configurar inscrição' }));
    const vagas = await screen.findByLabelText(/Número de vagas/);
    await waitFor(() => expect(vagas).toHaveValue(2));
    expect(screen.getByText('Inscrição aberta · 1 de 2 · 1 na espera')).toBeInTheDocument();
    fireEvent.change(vagas, { target: { value: '3' } });

    registration = { ...registration, vagas: 5, versao: registration.versao + 1 };
    activity = { ...OPEN, inscricao: { ...OPEN.inscricao, vagas: 5 } };
    people = { ...PEOPLE, vagas: 5 };
    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText(/Outra pessoa alterou esta configuração/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Número de vagas/)).toHaveValue(5);
    expect(await screen.findByText('Inscrição aberta · 1 de 5 · 1 na espera')).toBeInTheDocument();
    expect(screen.queryByText('Inscrição aberta · 1 de 2 · 1 na espera')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Inscritos/ }));
    expect(await screen.findByText('Confirmadas 1 de 5 · Aguardando 1')).toBeInTheDocument();
    expect(screen.queryByText('Confirmadas 1 de 2 · Aguardando 1')).not.toBeInTheDocument();
  });

  it('com outra falha ao salvar, nada e buscado de novo', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', OPEN, {
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({ status: 200, body: REGISTRATION }),
      [`PATCH /activities/${ACTIVITY.id}/registration`]: () => ({
        status: 500,
        body: { code: 'INTERNAL_ERROR', message: 'Falha interna' },
      }),
    });
    renderView();
    const vagas = await screen.findByLabelText(/Número de vagas/);
    await waitFor(() => expect(vagas).toHaveValue(2));
    fireEvent.change(vagas, { target: { value: '3' } });
    const reads = () => calls.filter((call) => call.key.startsWith('GET ')).length;
    const before = reads();

    fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(calls.filter((call) => call.key.startsWith('PATCH '))).toHaveLength(1);
    await act(async () => {});
    expect(reads()).toBe(before);
    expect(screen.getByLabelText(/Número de vagas/)).toHaveValue(3);
  });

  it('com as vagas mudadas por outra pessoa para o mesmo numero digitado, salva sem conflito', async () => {
    const { calls, saved } = await editWhileSomeoneElseSavesVagas('5');

    await waitFor(() => expect(saved().versao).toBe(REGISTRATION.versao + 2));
    expect(screen.queryByText(/Outra pessoa alterou esta configuração/)).not.toBeInTheDocument();
    const patches = calls.filter((call) => call.key.startsWith('PATCH /activities'));
    expect(patches.map((call) => call.body)).toEqual([
      expect.objectContaining({ versao: REGISTRATION.versao + 1, vagas: 5 }),
    ]);
  });

  it('antes da abertura, a pagina publica e os inscritos apontam para a configuracao', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', ACTIVITY);
    renderView();

    fireEvent.click(await screen.findByRole('tab', { name: 'Página pública' }));
    expect(await screen.findByText('Inscrição ainda não aberta')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Configurar inscrição' }));
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Configurar inscrição' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
  });

  it('o Nucleo ve os totais, os inscritos e a pagina publica ja publicada', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', OPEN, {
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({
        status: 200,
        body: REGISTRATION,
      }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
      [`GET /public/registrations/${REGISTRATION.codigoPublico}`]: () => ({
        status: 200,
        body: PUBLISHED,
      }),
    });
    window.history.replaceState(null, '', '/#inscritos');
    renderView();

    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '1 de 2 vagas confirmadas' })).toBeInTheDocument();
    expect(screen.getByText('1 vaga livre.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nova inscrição presencial' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Link e QR Code' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Encerrar inscrições' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Página pública' }));
    const page = await screen.findByRole('region', {
      name: 'Página pública da inscrição, só para leitura',
    });
    expect(
      await within(page).findByText('O Instituto usa os dados só para a inscrição.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Abrir a página pública/ })).toHaveAttribute(
      'href',
      REGISTRATION.linkPublico,
    );
  });

  it('a Gestao ve os nomes e opera a inscricao, sem o texto de restricao nem a ficha', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', OPEN, {
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({
        status: 200,
        body: REGISTRATION,
      }),
      [`GET /activities/${ACTIVITY.id}/registrations`]: () => ({ status: 200, body: PEOPLE }),
    });
    window.history.replaceState(null, '', '/#inscritos');
    renderView();

    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    expect(screen.queryByText(/Os nomes de quem se inscreveu ficam/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nova inscrição presencial' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ações de Ana Souza' }));
    expect(await screen.findByRole('menuitem', { name: 'Cancelar inscrição' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Ver ficha' })).not.toBeInTheDocument();
  });

  it('o perfil de consulta ve so os totais, sem configurar nem ver nomes', async () => {
    const calls = await signedInAs('ADMINISTRATIVO_FINANCEIRO', OPEN);
    window.history.replaceState(null, '', '/#inscritos');
    renderView();

    expect(
      await screen.findByText(/Os nomes de quem se inscreveu ficam com a Gestão e o Núcleo/),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '1 de 2 vagas confirmadas' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Link e QR Code' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Configurar inscrição' }));
    expect(
      await screen.findByText(/A configuração da inscrição é da Presidência e Gestão/),
    ).toBeInTheDocument();
    expect(calls.filter((call) => call.key.includes('/registration'))).toEqual([]);
  });

  it('inclui pergunta propria, que ja aparece na previa da pagina publica', async () => {
    let perguntas: unknown[] = [];
    const calls = await signedInAs('PRESIDENCIA_GESTAO', OPEN, {
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({ status: 200, body: REGISTRATION }),
      [`GET /public/registrations/${REGISTRATION.codigoPublico}`]: () => ({
        status: 200,
        body: PUBLISHED,
      }),
      [`GET /activities/${ACTIVITY.id}/registration/questions`]: () => ({
        status: 200,
        body: perguntas,
      }),
      [`POST /activities/${ACTIVITY.id}/registration/questions`]: (body) => {
        const created = {
          id: 'pergunta-1',
          atividadeId: ACTIVITY.id,
          versao: 1,
          ordem: 1,
          ativa: true,
          congelada: false,
          ...(body as object),
        };
        perguntas = [created];
        return { status: 201, body: created };
      },
    });
    renderView();

    const block = await screen.findByRole('region', { name: 'Perguntas desta atividade' });
    expect(await within(block).findByText('Nenhuma pergunta própria ainda')).toBeInTheDocument();
    fireEvent.click(within(block).getByRole('button', { name: 'Adicionar pergunta' }));
    fireEvent.change(within(block).getByLabelText('Pergunta'), {
      target: { value: 'Tamanho da camiseta' },
    });
    fireEvent.change(within(block).getByLabelText('Para que serve esta pergunta'), {
      target: { value: 'Para a camiseta da turma' },
    });
    fireEvent.click(within(block).getByRole('button', { name: 'Incluir pergunta' }));

    expect(await within(block).findByText('Tamanho da camiseta')).toBeInTheDocument();
    expect(
      calls.find((call) => call.key === `POST /activities/${ACTIVITY.id}/registration/questions`)
        ?.body,
    ).toEqual({
      tipo: 'TEXTO_CURTO',
      texto: 'Tamanho da camiseta',
      finalidade: 'Para a camiseta da turma',
      obrigatoria: false,
      opcoes: [],
    });
    const preview = screen.getByRole('region', { name: /Prévia da página pública/ });
    expect(
      await within(preview).findByLabelText('Tamanho da camiseta (opcional)'),
    ).toBeInTheDocument();
  });

  it('a recusa da pergunta aparece em texto fixo, sem a mensagem da API', async () => {
    const answers = [
      { status: 400, body: { code: 'INVALID_OPTIONS', message: 'Texto da API sobre opções' } },
      { status: 409, body: { code: 'CODIGO_NOVO', message: 'Mensagem crua da API' } },
    ];
    await signedInAs('PRESIDENCIA_GESTAO', OPEN, {
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({ status: 200, body: REGISTRATION }),
      [`GET /public/registrations/${REGISTRATION.codigoPublico}`]: () => ({
        status: 200,
        body: PUBLISHED,
      }),
      [`GET /activities/${ACTIVITY.id}/registration/questions`]: () => ({ status: 200, body: [] }),
      [`POST /activities/${ACTIVITY.id}/registration/questions`]: () =>
        answers.shift() ?? { status: 500 },
    });
    renderView();

    const block = await screen.findByRole('region', { name: 'Perguntas desta atividade' });
    fireEvent.click(await within(block).findByRole('button', { name: 'Adicionar pergunta' }));
    fireEvent.change(within(block).getByLabelText('Pergunta'), {
      target: { value: 'Tamanho da camiseta' },
    });
    fireEvent.change(within(block).getByLabelText('Para que serve esta pergunta'), {
      target: { value: 'Para a camiseta da turma' },
    });
    fireEvent.click(within(block).getByRole('button', { name: 'Incluir pergunta' }));
    expect(await within(block).findByRole('alert')).toHaveTextContent(
      'Só as perguntas de escolha têm opções: de 2 a 8, sem repetir.',
    );
    fireEvent.click(within(block).getByRole('button', { name: 'Incluir pergunta' }));
    await waitFor(() =>
      expect(within(block).getByRole('alert')).toHaveTextContent(
        'Não foi possível salvar a pergunta. Tente de novo.',
      ),
    );
    expect(within(block).queryByText(/Texto da API|Mensagem crua/)).not.toBeInTheDocument();
  });

  it('projeto de outro instrumento do endereco nao abre', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', OPEN, {
      [`GET /projects/${PROJECT.id}`]: () => ({
        status: 200,
        body: { ...PROJECT, instrumentoId: 'outro-instrumento' },
      }),
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({ status: 200, body: REGISTRATION }),
    });
    renderView();

    expect(await screen.findByText('Projeto não encontrado.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Encerrar inscrições' })).not.toBeInTheDocument();
  });

  it('sem os dados do projeto, a Gestao e avisada em vez de perder os botoes', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', OPEN, {
      [`GET /instruments/${INSTRUMENT.id}`]: () => ({
        status: 500,
        body: { code: 'INTERNAL_ERROR', message: 'Erro interno.' },
      }),
      [`GET /activities/${ACTIVITY.id}/registration`]: () => ({ status: 200, body: REGISTRATION }),
    });
    renderView();

    expect(await screen.findByRole('heading', { name: ACTIVITY.titulo })).toBeInTheDocument();
    expect(
      await screen.findByText(
        'Não foi possível carregar os dados do projeto: a inscrição fica só para consulta. Recarregue a página.',
      ),
    ).toBeInTheDocument();
  });

  it('atividade de outro projeto nao abre', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', ACTIVITY);
    renderView('outra-atividade');

    expect(await screen.findByText('Atividade não encontrada neste projeto.')).toBeInTheDocument();
  });
});
