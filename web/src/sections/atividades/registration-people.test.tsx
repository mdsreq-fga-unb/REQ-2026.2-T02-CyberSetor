import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearLocalSession, signIn } from '@/auth/session';
import { Toaster } from '@/components/ui/toast';
import type { Activity } from '@/types/atividades';
import type { RegisteredPerson, SituacaoInscricao } from '@/types/inscricoes';
import { RegistrationPeople } from './registration-list-dialog';

const PROJECT_ID = '00000000-0000-4000-8000-000000000010';

const ACTIVITY_1: Activity = {
  id: '00000000-0000-4000-8000-000000000061',
  versao: 1,
  projetoId: PROJECT_ID,
  titulo: 'Oficina de Teatro — Turma A',
  modalidade: { id: 'm1', nome: 'Oficina Formativa', ativo: true },
  responsavel: { id: 'r1', nome: 'Carlos Instrutor', ativo: true },
  data: '2026-05-10',
  horaInicio: '09:00',
  horaFim: '12:30',
  cargaHorariaMinutos: 210,
  local: 'Galpão SCS',
  inscricao: null,
  metas: [{ id: 'meta-1', ordem: 1, objetivo: 'Atender 100 jovens' }],
};

const ACTIVITY_2: Activity = {
  id: '00000000-0000-4000-8000-000000000062',
  versao: 1,
  projetoId: PROJECT_ID,
  titulo: 'Ensaio Geral Aberto',
  modalidade: { id: 'm2', nome: 'Apresentação Pública', ativo: true },
  responsavel: { id: 'r2', nome: 'Juliana Educadora', ativo: false },
  data: '2026-06-20',
  horaInicio: null,
  horaFim: null,
  cargaHorariaMinutos: null,
  local: 'Praça Central',
  inscricao: null,
  metas: [
    { id: 'meta-1', ordem: 1, objetivo: 'Atender 100 jovens' },
    { id: 'meta-2', ordem: 2, objetivo: 'Apresentação final' },
  ],
};

type Route = (
  body: unknown,
) => { status: number; body?: unknown } | Promise<{ status: number; body?: unknown }>;

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function person(
  nome: string,
  situacao: SituacaoInscricao,
  posicaoEspera: number | null,
): RegisteredPerson {
  return {
    id: `inscricao-${nome}`,
    participanteId: `participante-${nome}`,
    nome,
    idade: 30,
    menor: false,
    telefone: '61999998888',
    email: null,
    situacao,
    posicaoEspera,
    inscritoEm: '2026-10-28T13:00:00.000Z',
    autorizaComunicados: true,
    autorizaImagem: false,
    comunicadosRevogacao: null,
    imagemRevogacao: null,
    responsavelNome: null,
    responsavelTelefone: null,
    cancelamento: null,
    cadastroExistente: null,
    contatoEm: null,
  };
}

async function signedInAs(perfil: string, routes: Record<string, Route>) {
  const calls: { key: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const key = `${init.method ?? 'GET'} ${new URL(url).pathname.replace(/^\/v1/, '')}`;
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ key, body });
      if (key === 'POST /auth/login') {
        return json(200, { accessToken: 't', perfil, deveTrocarSenha: false });
      }
      const route = routes[key];
      if (!route) return json(404, { code: 'NOT_FOUND', message: key });
      const result = await route(body);
      return json(result.status, result.body);
    }),
  );
  await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
  return calls;
}

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
let current: QueryClient;

function people(activity: Activity, editable: boolean, opensRecord: boolean) {
  return (
    <QueryClientProvider client={current}>
      <RegistrationPeople activity={activity} editable={editable} opensRecord={opensRecord} />
    </QueryClientProvider>
  );
}

function renderPeople(activity: Activity = ACTIVITY_1, editable = true, opensRecord = true) {
  current = client();
  return render(people(activity, editable, opensRecord));
}

describe('RegistrationPeople', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.restoreAllMocks();
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  });

  it('Nucleo ve os inscritos confirmados e a lista de espera pela posicao', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 1, inscritos: 1, emEspera: 1 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => ({
        status: 200,
        body: {
          vagas: 1,
          confirmadas: 1,
          emEspera: 1,
          canceladas: 0,
          inscricoes: [
            { ...person('Ana Souza', 'CONFIRMADA', null), cadastroExistente: 'REAPROVEITADO' },
            {
              ...person('Bruno Lima', 'LISTA_ESPERA', 1),
              cadastroExistente: 'CPF',
              menor: true,
              responsavelNome: 'Carla Lima',
            },
          ],
        },
      }),
    });
    renderPeople();

    expect(
      await screen.findByText('1 de 1 vagas confirmadas · 1 na lista de espera'),
    ).toBeInTheDocument();
    const confirmadas = screen.getByRole('region', { name: 'Vagas confirmadas (1)' });
    expect(within(confirmadas).getByText('Ana Souza')).toBeInTheDocument();
    expect(within(confirmadas).getByText('Cadastro já existente')).toBeInTheDocument();
    const espera = screen.getByRole('region', { name: 'Lista de espera (1)' });
    expect(
      within(espera).getByRole('table', { name: 'Pessoas na lista de espera, pela posição.' }),
    ).toBeInTheDocument();
    expect(within(espera).getByText(/1º ·/)).toBeInTheDocument();
    expect(within(espera).getByText('Bruno Lima', { exact: false })).toBeInTheDocument();
    expect(within(espera).getByText('Menor')).toBeInTheDocument();
    expect(within(espera).getByText('Possível cadastro repetido (CPF)')).toBeInTheDocument();
    expect(within(espera).getByText(/Responsável: Carla Lima/)).toBeInTheDocument();

    // Sem vaga livre, a pessoa da espera só pode ter a inscrição cancelada.
    fireEvent.click(within(espera).getByRole('button', { name: 'Ações de Bruno Lima' }));
    expect(await screen.findByRole('menuitem', { name: 'Cancelar inscrição' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Confirmar vaga' })).not.toBeInTheDocument();
  });

  const lista = (
    confirmadas: RegisteredPerson[],
    espera: RegisteredPerson[],
    canceladas: RegisteredPerson[] = [],
  ) => ({
    status: 200,
    body: {
      vagas: 2,
      confirmadas: confirmadas.length,
      emEspera: espera.length,
      canceladas: canceladas.length,
      inscricoes: [...confirmadas, ...espera, ...canceladas],
    },
  });

  it('depois da revogacao, a linha diz o que foi revogado em vez de dizer que autoriza', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () =>
        lista(
          [
            {
              ...person('Davi Rocha', 'CONFIRMADA', null),
              autorizaImagem: true,
              imagemRevogacao: { pedidoEm: '2026-12-04', canal: 'TELEFONE' },
            },
            {
              ...person('Elisa Prado', 'CONFIRMADA', null),
              autorizaImagem: true,
              comunicadosRevogacao: { pedidoEm: '2026-11-30', canal: 'EMAIL' },
              imagemRevogacao: { pedidoEm: '2026-12-01', canal: 'PRESENCIAL' },
            },
          ],
          [person('Fábio Reis', 'LISTA_ESPERA', 1)],
        ),
    });
    renderPeople();

    expect(
      await screen.findByText(
        '30 anos · Autoriza comunicados · Imagem e voz: revogada em 04/12/2026 (telefone)',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        '30 anos · Sem autorizações · Comunicados: revogada em 30/11/2026 (e-mail) · Imagem e voz: revogada em 01/12/2026 (presencial)',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('30 anos · Autoriza comunicados')).toBeInTheDocument();
    expect(screen.queryByText(/Autoriza comunicados e imagem/)).not.toBeInTheDocument();
  });

  it('o telefone do inscrito abre o WhatsApp com a mensagem de confirmacao pronta', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 0 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => lista([ana], []),
    });
    renderPeople();
    const links = await screen.findAllByRole('link', {
      name: /\(61\) 99999-8888: confirmar a participação de Ana Souza pelo WhatsApp/,
    });
    const mensagem =
      'Olá, Ana Souza! Aqui é do Instituto No Setor. Você se inscreveu em Oficina de Teatro — Turma A, dia 10/05/2026. Você confirma a participação?';
    for (const link of links) {
      expect(link).toHaveAttribute(
        'href',
        `https://wa.me/5561999998888?text=${encodeURIComponent(mensagem)}`,
      );
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('a pessoa anonimizada, sem telefone, fica sem link e sem separador solto', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const anonima = { ...person('Participante anonimizado', 'CONFIRMADA', null), telefone: '' };
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 2, emEspera: 0 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => lista([ana, anonima], []),
    });
    const { container } = renderPeople();
    expect(
      await screen.findAllByRole('link', { name: /confirmar a participação de Ana Souza/ }),
    ).not.toHaveLength(0);

    const row = container.querySelector<HTMLElement>(`[data-inscricao="${anonima.id}"]`)!;
    expect(within(row).getAllByText(/28\/10\/2026/)).not.toHaveLength(0);
    expect(within(row).queryByText(/^·/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /confirmar a participação de Participante anonimizado/ }),
    ).not.toBeInTheDocument();
  });

  it('as respostas as perguntas proprias abrem na linha da pessoa', async () => {
    const ana = {
      ...person('Ana Souza', 'CONFIRMADA', null),
      respostas: [
        { perguntaId: 'p1', texto: 'Já tocou?', tipo: 'SIM_NAO' as const, valor: true },
        {
          perguntaId: 'p2',
          texto: 'Quais dias?',
          tipo: 'MULTIPLA' as const,
          valor: ['Sábado', 'Domingo'],
        },
        { perguntaId: 'p3', texto: 'Desde quando?', tipo: 'DATA' as const, valor: '2025-03-01' },
      ],
    };
    const bruno = person('Bruno Lima', 'CONFIRMADA', null);
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => lista([ana, bruno], []),
    });
    renderPeople();

    const toggle = await screen.findByRole('button', {
      name: /Ver respostas \(3\)\s*de Ana Souza/,
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Já tocou?')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /respostas.*Bruno Lima/ })).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const terms = screen.getAllByRole('term').map((term) => term.textContent);
    const values = screen.getAllByRole('definition').map((value) => value.textContent);
    expect(terms).toEqual(['Já tocou?', 'Quais dias?', 'Desde quando?']);
    expect(values).toEqual(['Sim', 'Sábado, Domingo', '01/03/2025']);
  });

  const listaEquipe = (confirmadas: RegisteredPerson[], aguardando: RegisteredPerson[]) => ({
    status: 200,
    body: { ...lista(confirmadas, aguardando).body, confirmacaoPelaEquipe: true },
  });

  it('com a vaga confirmada pela equipe, mostra quem aguarda e confirma a vaga', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const bruno = person('Bruno Lima', 'LISTA_ESPERA', 1);
    const brunoConfirmado = { ...bruno, situacao: 'CONFIRMADA' as const, posicaoEspera: null };
    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 1 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => listaEquipe([ana], [bruno]),
      [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 200,
        body: { promocaoAutomatica: false, listaEspera: true, confirmacaoPelaEquipe: true },
      }),
      [`POST /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(bruno.id)}/confirmation`]:
        () => listaEquipe([ana, brunoConfirmado], []),
    });
    renderPeople();
    expect(await screen.findByText('Confirmadas 1 de 2 · Aguardando 1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Imprimir folha de presença/ })).toHaveAttribute(
      'href',
      `/folha-de-presenca/${ACTIVITY_1.projetoId}/${ACTIVITY_1.id}`,
    );
    const aguardando = screen.getByRole('region', { name: 'Aguardando confirmação (1)' });
    expect(
      within(aguardando).getByRole('table', {
        name: 'Pessoas aguardando confirmação, pela ordem de chegada.',
      }),
    ).toBeInTheDocument();
    expect(within(aguardando).queryByText(/1º ·/)).not.toBeInTheDocument();
    fireEvent.click(within(aguardando).getByRole('button', { name: 'Ações de Bruno Lima' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Confirmar vaga' }));

    expect(
      await screen.findByRole('region', { name: 'Vagas confirmadas (2)' }),
    ).toBeInTheDocument();
    expect(calls.some((c) => c.key.startsWith('POST') && c.key.endsWith('/confirmation'))).toBe(
      true,
    );
  });

  it('desfaz a confirmacao depois de confirmar no dialogo', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const anaAguardando = { ...ana, situacao: 'LISTA_ESPERA' as const, posicaoEspera: 1 };
    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 0 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => listaEquipe([ana], []),
      [`DELETE /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(ana.id)}/confirmation`]:
        () => listaEquipe([], [anaAguardando]),
    });
    renderPeople();
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Ana Souza' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Desfazer confirmação' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(calls.some((c) => c.key.startsWith('DELETE'))).toBe(false);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Desfazer confirmação' }));

    expect(
      await screen.findByRole('region', { name: 'Aguardando confirmação (1)' }),
    ).toBeInTheDocument();
  });

  it('recusa ao confirmar a vaga aparece em texto fixo, sem a mensagem da API', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const bruno = person('Bruno Lima', 'LISTA_ESPERA', 1);
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 1 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => listaEquipe([ana], [bruno]),
      [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 200,
        body: { promocaoAutomatica: false, listaEspera: true, confirmacaoPelaEquipe: true },
      }),
      [`POST /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(bruno.id)}/confirmation`]:
        () => ({ status: 409, body: { code: 'NO_VACANCY', message: 'detalhe da API' } }),
    });
    current = client();
    render(<Toaster>{people(ACTIVITY_1, true, true)}</Toaster>);
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Bruno Lima' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Confirmar vaga' }));

    expect(
      await screen.findByText('Não há vaga livre. Aumente as vagas da inscrição para confirmar.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('detalhe da API')).not.toBeInTheDocument();
  });

  it('recusa ao desfazer a confirmacao aparece em texto fixo, sem a mensagem da API', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 0 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => listaEquipe([ana], []),
      [`DELETE /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(ana.id)}/confirmation`]:
        () => ({ status: 409, body: { code: 'NOT_CONFIRMED', message: 'detalhe da API' } }),
    });
    renderPeople();
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Ana Souza' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Desfazer confirmação' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Desfazer confirmação' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Esta inscrição não está confirmada. Atualize a lista.',
    );
    expect(screen.queryByText('detalhe da API')).not.toBeInTheDocument();
  });

  it('recusa ao cancelar a inscricao aparece em texto fixo, sem a mensagem da API', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 0 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => lista([ana], []),
      [`POST /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(ana.id)}/cancellation`]:
        () => ({ status: 409, body: { code: 'ALREADY_CANCELLED', message: 'detalhe da API' } }),
    });
    renderPeople();
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Ana Souza' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Cancelar inscrição' }));
    fireEvent.change(await screen.findByLabelText('Canal do pedido'), {
      target: { value: 'WHATSAPP' },
    });
    fireEvent.change(screen.getByLabelText('Data do pedido'), { target: { value: '2026-10-29' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar inscrição' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esta inscrição já foi cancelada. Atualize a lista.',
    );
    expect(screen.queryByText('detalhe da API')).not.toBeInTheDocument();
  });

  describe('foco quando a pessoa muda de secao', () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const anaAguardando = { ...ana, situacao: 'LISTA_ESPERA' as const, posicaoEspera: 1 };
    const bruno = person('Bruno Lima', 'LISTA_ESPERA', 1);
    const brunoConfirmado = { ...bruno, situacao: 'CONFIRMADA' as const, posicaoEspera: null };

    async function teamList(routes: Record<string, Route>) {
      await signedInAs('NUCLEO_PEDAGOGICO', {
        [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => listaEquipe([ana], [bruno]),
        [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
          status: 200,
          body: { promocaoAutomatica: false, listaEspera: true, confirmacaoPelaEquipe: true },
        }),
        ...routes,
      });
      renderPeople();
      await screen.findByText('Confirmadas 1 de 2 · Aguardando 1');
    }

    async function openMenu(region: string, nome: string) {
      const trigger = within(screen.getByRole('region', { name: region })).getByRole('button', {
        name: `Ações de ${nome}`,
      });
      trigger.focus();
      fireEvent.click(trigger);
      return trigger;
    }

    it('depois de confirmar a vaga, o foco vai para a pessoa entre as confirmadas', async () => {
      await teamList({
        [`POST /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(bruno.id)}/confirmation`]:
          () => listaEquipe([ana, brunoConfirmado], []),
      });
      const before = await openMenu('Aguardando confirmação (1)', 'Bruno Lima');
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Confirmar vaga' }));

      const confirmed = await screen.findByRole('region', { name: 'Vagas confirmadas (2)' });
      const moved = within(confirmed).getByRole('button', { name: 'Ações de Bruno Lima' });
      await waitFor(() => expect(moved).toHaveFocus());
      expect(moved).not.toBe(before);
      const scrolled = vi.mocked(Element.prototype.scrollIntoView).mock;
      expect(scrolled.calls[scrolled.contexts.indexOf(moved)]).toEqual([{ block: 'center' }]);
    });

    it('depois de desfazer a confirmacao, o foco vai para a pessoa entre quem aguarda', async () => {
      await teamList({
        [`DELETE /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(ana.id)}/confirmation`]:
          () => listaEquipe([], [anaAguardando, bruno]),
      });
      const before = await openMenu('Vagas confirmadas (1)', 'Ana Souza');
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Desfazer confirmação' }));
      const dialog = await screen.findByRole('alertdialog');
      fireEvent.click(within(dialog).getByRole('button', { name: 'Desfazer confirmação' }));

      const waiting = await screen.findByRole('region', { name: 'Aguardando confirmação (2)' });
      const moved = within(waiting).getByRole('button', { name: 'Ações de Ana Souza' });
      await waitFor(() => expect(moved).toHaveFocus());
      expect(moved).not.toBe(before);
      const scrolled = vi.mocked(Element.prototype.scrollIntoView).mock;
      expect(scrolled.calls[scrolled.contexts.indexOf(moved)]).toEqual([{ block: 'center' }]);
    });

    it('o Esc no desfazer devolve o foco a pessoa, que fica onde estava', async () => {
      await teamList({});
      const before = await openMenu('Vagas confirmadas (1)', 'Ana Souza');
      fireEvent.click(await screen.findByRole('menuitem', { name: 'Desfazer confirmação' }));
      fireEvent.keyDown(await screen.findByRole('alertdialog'), { key: 'Escape' });

      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      await waitFor(() => expect(before).toHaveFocus());
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    });
  });

  it('clicar no telefone marca o contato feito, e o menu limpa o contato', async () => {
    const ana = person('Ana Souza', 'LISTA_ESPERA', 1);
    const anaContatada = { ...ana, contatoEm: '2026-11-28T14:00:00.000Z' };
    let contatada = false;
    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 0, emEspera: 1 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () =>
        listaEquipe([], [contatada ? anaContatada : ana]),
      [`PUT /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(ana.id)}/contact`]:
        () => {
          contatada = true;
          return listaEquipe([], [anaContatada]);
        },
      [`DELETE /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(ana.id)}/contact`]:
        () => {
          contatada = false;
          return listaEquipe([], [ana]);
        },
    });
    renderPeople();
    const [link] = await screen.findAllByRole('link', { name: /Ana Souza pelo WhatsApp/ });
    fireEvent.click(link);
    expect(await screen.findByText('Contato em 28/11')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ações de Ana Souza' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Limpar contato' }));
    await waitFor(() => expect(screen.queryByText('Contato em 28/11')).not.toBeInTheDocument());
    expect(
      calls.map((c) => c.key.split(' ')[0]).filter((_, i) => calls[i].key.endsWith('/contact')),
    ).toEqual(['PUT', 'DELETE']);
  });

  it('cancela a inscricao com o canal e a data do pedido e mostra a cancelada a parte', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const anaCancelada = {
      ...ana,
      situacao: 'CANCELADA' as const,
      cancelamento: { pedidoEm: '2026-10-29', canal: 'WHATSAPP' as const },
    };
    let cancelled = false;
    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 0 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () =>
        cancelled ? lista([], [], [anaCancelada]) : lista([ana], []),
      [`POST /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(ana.id)}/cancellation`]:
        () => {
          cancelled = true;
          return lista([], [], [anaCancelada]);
        },
    });
    renderPeople();
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Ana Souza' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Cancelar inscrição' }));
    expect(
      await screen.findByText(/A vaga de Ana Souza fica livre para uma nova inscrição/),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Canal do pedido'), { target: { value: 'WHATSAPP' } });
    fireEvent.change(screen.getByLabelText('Data do pedido'), { target: { value: '2026-10-29' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar inscrição' }));

    const canceladas = await screen.findByRole('region', { name: 'Canceladas (1)' });
    expect(
      within(canceladas).getByText('Cancelada a pedido em 29/10/2026 · WhatsApp'),
    ).toBeInTheDocument();
    // A cancelada só abre a ficha.
    fireEvent.click(within(canceladas).getByRole('button', { name: 'Ações de Ana Souza' }));
    expect(await screen.findByRole('menuitem', { name: 'Ver ficha' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Cancelar inscrição' })).not.toBeInTheDocument();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(calls.find((c) => c.key.endsWith('/cancellation'))?.body).toEqual({
      canal: 'WHATSAPP',
      pedidoEm: '2026-10-29',
    });
  });

  it('quem nao abre a ficha opera a inscricao pelo mesmo menu, sem Ver ficha', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const routes = {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 0 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => lista([ana], []),
      [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 200,
        body: { promocaoAutomatica: false, listaEspera: true },
      }),
    };
    await signedInAs('NUCLEO_PEDAGOGICO', routes);
    renderPeople(ACTIVITY_1, true, true);
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Ana Souza' }));
    expect(await screen.findByRole('menuitem', { name: 'Ver ficha' })).toBeInTheDocument();
    cleanup();

    renderPeople(ACTIVITY_1, true, false);
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Ana Souza' }));
    expect(
      await screen.findByRole('menuitem', { name: 'Marcar contato feito' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Cancelar inscrição' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Ver ficha' })).not.toBeInTheDocument();
  });

  it('com vaga livre, o Nucleo confirma a vaga de quem esta na espera', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const bruno = person('Bruno Lima', 'LISTA_ESPERA', 1);
    const brunoConfirmado = { ...bruno, situacao: 'CONFIRMADA' as const, posicaoEspera: null };
    let confirmed = false;
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 1 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () =>
        confirmed ? lista([ana, brunoConfirmado], []) : lista([ana], [bruno]),
      [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 200,
        body: { promocaoAutomatica: false, listaEspera: true },
      }),
      [`POST /activities/${ACTIVITY_1.id}/registrations/${encodeURIComponent(bruno.id)}/confirmation`]:
        () => {
          confirmed = true;
          return lista([ana, brunoConfirmado], []);
        },
    });
    renderPeople();
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Bruno Lima' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Confirmar vaga' }));

    expect(
      await screen.findByRole('region', { name: 'Vagas confirmadas (2)' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Lista de espera/ })).not.toBeInTheDocument();
  });

  it('sem promocao automatica, o cancelamento avisa que a Gestao ou o Nucleo escolhe quem confirmar', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const bruno = person('Bruno Lima', 'LISTA_ESPERA', 1);
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 1, inscritos: 1, emEspera: 1 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => lista([ana], [bruno]),
      [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 200,
        body: { promocaoAutomatica: false, listaEspera: true },
      }),
    });
    renderPeople();
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Ana Souza' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Cancelar inscrição' }));

    expect(
      await screen.findByText(
        /A vaga de Ana Souza fica livre para a Gestão ou o Núcleo confirmar alguém da lista de espera\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/passa para a primeira da lista de espera/)).not.toBeInTheDocument();
  });

  it('com promocao automatica ligada, nao oferece confirmacao manual mesmo com vaga livre', async () => {
    const ana = person('Ana Souza', 'CONFIRMADA', null);
    const bruno = person('Bruno Lima', 'LISTA_ESPERA', 1);
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 1 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () => lista([ana], [bruno]),
      [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 200,
        body: { promocaoAutomatica: true, listaEspera: true },
      }),
    });
    renderPeople();
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Bruno Lima' }));
    expect(await screen.findByRole('menuitem', { name: 'Cancelar inscrição' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Confirmar vaga' })).not.toBeInTheDocument();
  });

  it('ao trocar de atividade, a lista de inscritos nao mostra as pessoas da anterior', async () => {
    let releaseSecond: () => void = () => undefined;
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [
          { ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 0 } },
          { ...ACTIVITY_2, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 0 } },
        ],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () =>
        lista([person('Ana Souza', 'CONFIRMADA', null)], []),
      [`GET /activities/${ACTIVITY_2.id}/registrations`]: () =>
        new Promise((resolve) => {
          releaseSecond = () => resolve(lista([person('Caio Reis', 'CONFIRMADA', null)], []));
        }),
    });
    const { rerender } = renderPeople();
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    rerender(people(ACTIVITY_2, true, true));

    await waitFor(() => expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument());
    releaseSecond();
    expect(await screen.findByText('Caio Reis')).toBeInTheDocument();
  });

  it('com o instrumento inativo, o Nucleo ve os inscritos e abre a ficha, sem confirmar nem cancelar', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT_ID}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 1 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registrations`]: () =>
        lista([person('Ana Souza', 'CONFIRMADA', null)], [person('Bruno Lima', 'LISTA_ESPERA', 1)]),
      [`GET /participants/${encodeURIComponent('participante-Ana Souza')}`]: () => ({
        status: 200,
        body: {
          id: 'participante-Ana Souza',
          versao: 1,
          nome: 'Ana Souza',
          nomePreferencia: null,
          telefone: '61999998888',
          dataNascimento: '1990-05-20',
          idade: 36,
          email: null,
          cpf: null,
          bairroRegiao: null,
          escolaridade: null,
          anonimizadoEm: null,
          inscricoes: [],
        },
      }),
    });
    renderPeople(ACTIVITY_1, false);
    fireEvent.click(await screen.findByRole('button', { name: 'Ações de Ana Souza' }));

    expect(screen.queryByRole('menuitem', { name: 'Cancelar inscrição' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Confirmar vaga' })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Ver ficha' }));
    // A ficha abre sobre a lista, com o título no nome da pessoa.
    expect(await screen.findByRole('heading', { name: 'Ana Souza' })).toBeInTheDocument();
  });
});
