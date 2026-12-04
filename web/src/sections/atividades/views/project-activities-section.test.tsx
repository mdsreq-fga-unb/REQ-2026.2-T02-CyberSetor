import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearLocalSession, signIn } from '@/auth/session';
import { shiftMonth } from '@/components/month-agenda';
import { todayInBrasilia } from '@/lib/br';
import type { Activity } from '@/types/atividades';
import type { Instrument } from '@/types/instrumentos';
import type { Goal } from '@/types/metas';
import type { Project } from '@/types/projetos';
import { ProjectActivitiesSection } from './project-activities-section';

const INSTRUMENT: Instrument = {
  id: '00000000-0000-4000-8000-000000000001',
  versao: 1,
  tipo: 'PARCERIA',
  orgaoConcedente: 'Ministério da Cultura',
  numeroProcesso: '01400.000123/2026-11',
  valorGlobal: '150000.00',
  dataCelebracao: '2026-01-01',
  vigenciaInicio: '2026-01-01',
  vigenciaFim: '2026-12-31',
  ativo: true,
  documentoFormalEm: null,
  nome: null,
  codigo: null,
  numeroInstrumento: null,
  situacao: 'EM_EXECUCAO',
  situacaoObservacao: null,
  situacaoPrevisao: null,
  situacaoDesde: '2026-11-10T15:00:00.000Z',
};

const PROJECT: Project = {
  id: '00000000-0000-4000-8000-000000000010',
  versao: 1,
  instrumentoId: INSTRUMENT.id,
  codigo: 'PRJ-01',
  titulo: 'Oficinas de Arte',
  coordenador: {
    id: '00000000-0000-4000-8000-000000000020',
    nome: 'Maria Clara',
    ativo: true,
  },
  inicio: '2026-02-01',
  fim: '2026-11-30',
};

const ACTIVITY_1: Activity = {
  id: '00000000-0000-4000-8000-000000000061',
  versao: 1,
  projetoId: PROJECT.id,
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
  projetoId: PROJECT.id,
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

const REGISTRATION_PAGE = (activity: Activity) =>
  `/instrumentos/${INSTRUMENT.id}/projetos/${PROJECT.id}/atividades/${activity.id}/inscricao`;

function renderSection(instrument = INSTRUMENT, project = PROJECT, goals: Goal[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ProjectActivitiesSection instrument={instrument} project={project} goals={goals} />
    </QueryClientProvider>,
  );
}

describe('ProjectActivitiesSection', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('exibe estado vazio quando nao ha atividades cadastradas', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [] }),
    });
    renderSection();

    expect(
      await screen.findByText('Nenhuma atividade cadastrada neste projeto'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Nova atividade' }).length).toBeGreaterThan(0);
  });

  it('exibe mensagem de erro quando falha ao carregar com 403', async () => {
    await signedInAs('CONCEDENTE_AUDITORIA', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 403,
        body: { code: 'FORBIDDEN', message: 'Sem permissão' },
      }),
    });
    renderSection();

    expect(await screen.findByText('O seu perfil não consulta atividades.')).toBeInTheDocument();
  });

  it('renderiza tabela de atividades com badges de metas e responsavel inativo indicado', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [ACTIVITY_1, ACTIVITY_2],
      }),
    });
    renderSection();

    expect(await screen.findByText('Oficina de Teatro — Turma A')).toBeInTheDocument();
    expect(screen.getByText('Oficina Formativa')).toBeInTheDocument();
    expect(screen.getAllByText('Meta 1').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Meta 2').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Carlos Instrutor').length).toBeGreaterThan(0);

    // Horario e carga horaria; a atividade anterior ao horario mostra so a data
    expect(screen.getAllByText(/10\/05\/2026 · 9h às 12h30 · 3 h 30 min/).length).toBeGreaterThan(
      0,
    );
    expect(screen.getAllByText('20/06/2026').length).toBeGreaterThan(0);

    // Responsavel desativado (Juliana Educadora)
    expect(screen.getAllByText('Juliana Educadora').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Conta desativada').length).toBeGreaterThan(0);

    // Botoes de acoes para perfil de gestao
    expect(screen.getByRole('button', { name: 'Nova atividade' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    ).toBeInTheDocument();
  });

  it('a etapa ligada a atividade aparece pelo numero dela', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [ACTIVITY_2] }),
    });
    renderSection(INSTRUMENT, PROJECT, [
      { id: 'meta-1', ordem: 1, numero: '4.1', metaPaiId: 'meta-4' } as Goal,
      { id: 'meta-2', ordem: 2, numero: '2', metaPaiId: null } as Goal,
    ]);

    const [step] = await screen.findAllByText('Etapa 4.1');
    expect(step.parentElement).toHaveTextContent(/^Meta 2Etapa 4\.1$/);
    expect(screen.queryByText('Meta 1')).not.toBeInTheDocument();
  });

  it('mostra a situacao da inscricao com a acao visivel de abrir ou divulgar', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [
          { ...ACTIVITY_1, inscricao: { aberta: true, vagas: 30, inscritos: 12, emEspera: 0 } },
          ACTIVITY_2,
        ],
      }),
    });
    renderSection();

    expect((await screen.findAllByText('Inscrição aberta · 12 de 30')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Inscrição não aberta').length).toBeGreaterThan(0);
    expect(
      screen.getByRole('link', { name: `Abrir inscrição de ${ACTIVITY_2.titulo}` }),
    ).toHaveAttribute('href', REGISTRATION_PAGE(ACTIVITY_2));

    fireEvent.click(
      screen.getByRole('button', { name: `Divulgar a inscrição de ${ACTIVITY_1.titulo}` }),
    );
    expect(
      await screen.findByRole('heading', { name: 'Divulgar inscrição da atividade' }),
    ).toBeInTheDocument();
  });

  it('perfil de consulta ve a situacao da inscricao sem as acoes', async () => {
    await signedInAs('ADMINISTRATIVO_FINANCEIRO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [
          { ...ACTIVITY_1, inscricao: { aberta: false, vagas: 30, inscritos: 30, emEspera: 2 } },
        ],
      }),
    });
    renderSection();

    expect(
      (await screen.findAllByText('Inscrição encerrada · 30 de 30 · 2 na espera')).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Divulgar/ })).not.toBeInTheDocument();
  });

  it('mostra quando as vagas foram preenchidas com a inscricao ainda aberta', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 30, inscritos: 30 } }],
      }),
    });
    renderSection();

    expect((await screen.findAllByText('Vagas preenchidas · 30 de 30')).length).toBeGreaterThan(0);
  });

  it('encerra a inscricao pelo menu da atividade com a versao atual', async () => {
    let aberta = true;
    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta, vagas: 30, inscritos: 12 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 200,
        body: { atividadeId: ACTIVITY_1.id, versao: 4, aberta, vagas: 30 },
      }),
      [`PATCH /activities/${ACTIVITY_1.id}/registration`]: (body) => {
        aberta = (body as { aberta: boolean }).aberta;
        return { status: 200, body: { atividadeId: ACTIVITY_1.id, versao: 5, aberta, vagas: 30 } };
      },
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Encerrar inscrições' }));
    expect(await screen.findByText(/Quem já se inscreveu continua inscrito/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar inscrições' }));

    expect((await screen.findAllByText('Inscrição encerrada · 12 de 30')).length).toBeGreaterThan(
      0,
    );
    expect(calls.find((c) => c.key.startsWith('PATCH'))?.body).toEqual({
      versao: 4,
      aberta: false,
    });
  });

  it('reabrir com o prazo vencido pede um prazo novo e envia com ele', async () => {
    const dia = (offset: number) =>
      new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    const atividade = { ...ACTIVITY_1, data: dia(30) };
    const calls = await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [{ ...atividade, inscricao: { aberta: false, vagas: 30, inscritos: 12 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 200,
        body: {
          atividadeId: ACTIVITY_1.id,
          versao: 3,
          aberta: false,
          vagas: 30,
          prazoInscricao: dia(-2),
          prazoHora: '18:00',
        },
      }),
      [`PATCH /activities/${ACTIVITY_1.id}/registration`]: (body) => ({
        status: 200,
        body: { atividadeId: ACTIVITY_1.id, versao: 4, vagas: 30, ...(body as object) },
      }),
    });
    const patch = () => calls.find((c) => c.key.startsWith('PATCH'));
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Reabrir inscrições' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reabrir inscrições' }));

    expect(await screen.findByText(/O prazo de inscrição terminou em/)).toBeInTheDocument();
    expect(patch()).toBeUndefined();

    fireEvent.click(screen.getByRole('button', { name: 'Reabrir inscrições' }));
    expect(await screen.findByText('Informe a data do prazo novo.')).toBeInTheDocument();

    // Depois da atividade e hora de hoje que já passou são recusados sem chamar a API.
    fireEvent.change(screen.getByLabelText('Inscrições até'), { target: { value: dia(31) } });
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir inscrições' }));
    expect(await screen.findByText(/O prazo vai até a data da atividade/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Inscrições até'), {
      target: { value: todayInBrasilia() },
    });
    fireEvent.change(screen.getByLabelText('Hora do prazo'), { target: { value: '00:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir inscrições' }));
    expect(await screen.findByText('Esse horário de hoje já passou.')).toBeInTheDocument();
    expect(patch()).toBeUndefined();

    fireEvent.change(screen.getByLabelText('Hora do prazo'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Inscrições até'), { target: { value: dia(5) } });
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir inscrições' }));

    await waitFor(() =>
      expect(patch()?.body).toEqual({
        versao: 3,
        aberta: true,
        prazoInscricao: dia(5),
        prazoHora: null,
      }),
    );
  });

  it('oferece reabrir a inscricao encerrada e mostra a recusa do servidor', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: false, vagas: 30, inscritos: 12 } }],
      }),
      [`GET /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 200,
        body: { atividadeId: ACTIVITY_1.id, versao: 2, aberta: false, vagas: 30 },
      }),
      [`PATCH /activities/${ACTIVITY_1.id}/registration`]: () => ({
        status: 403,
        body: { code: 'FORBIDDEN', message: 'Sem permissão' },
      }),
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Reabrir inscrições' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reabrir inscrições' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O seu perfil não tem permissão para alterar a inscrição desta atividade.',
    );
  });

  it('atividade sem inscricao nao oferece encerrar nem link', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [ACTIVITY_1] }),
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    );
    expect(await screen.findByRole('menuitem', { name: 'Abrir inscrição' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: /Encerrar|Link e QR Code/ })).toBeNull();
  });

  it('a inscricao e os inscritos abrem na pagina da inscricao da atividade', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [{ ...ACTIVITY_1, inscricao: { aberta: true, vagas: 2, inscritos: 1, emEspera: 0 } }],
      }),
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    );
    expect(await screen.findByRole('menuitem', { name: 'Inscrição' })).toHaveAttribute(
      'href',
      REGISTRATION_PAGE(ACTIVITY_1),
    );
    expect(screen.getByRole('menuitem', { name: 'Ver inscritos' })).toHaveAttribute(
      'href',
      `${REGISTRATION_PAGE(ACTIVITY_1)}#inscritos`,
    );
    expect(screen.queryByRole('menuitem', { name: 'Configurar inscrição' })).toBeNull();
  });

  it('alterna para a agenda do mes e guarda a escolha', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T15:00:00.000Z'));
    const month = '2026-12';
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [
          { ...ACTIVITY_1, data: `${month}-15` },
          { ...ACTIVITY_2, data: `${shiftMonth(month, 1)}-15` },
        ],
      }),
    });
    renderSection();

    await screen.findByText(ACTIVITY_1.titulo);
    expect(screen.getByRole('button', { name: 'Lista' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Agenda' }));

    expect(screen.getByRole('button', { name: 'Agenda' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('columnheader', { name: 'Responsável' })).not.toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: new RegExp(ACTIVITY_1.titulo) });
    expect(links[0]).toHaveAttribute('href', REGISTRATION_PAGE(ACTIVITY_1));
    expect(screen.queryByText(ACTIVITY_2.titulo)).not.toBeInTheDocument();
    expect(window.localStorage.getItem('cybersetor-atividades-visao')).toBe('AGENDA');
    window.localStorage.removeItem('cybersetor-atividades-visao');
  });

  it('perfil de consulta (ADMINISTRATIVO_FINANCEIRO) consulta mas nao altera', async () => {
    await signedInAs('ADMINISTRATIVO_FINANCEIRO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [ACTIVITY_1],
      }),
    });
    renderSection();

    expect(await screen.findByText('Oficina de Teatro — Turma A')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nova atividade' })).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    );
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Ver chamada']);
  });

  it('a Gestao tem no menu os inscritos e a inscricao presencial, como o Nucleo', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [
          { ...ACTIVITY_1, inscricao: { aberta: true, vagas: 30, inscritos: 12, emEspera: 0 } },
        ],
      }),
    });
    renderSection();

    expect(await screen.findByText('Oficina de Teatro — Turma A')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    );
    const items = (await screen.findAllByRole('menuitem')).map((item) => item.textContent);
    expect(items).toContain('Editar atividade');
    expect(items).toContain('Nova inscrição presencial');
    expect(items).toContain('Ver inscritos');
  });

  it('instrumento inativo exibe aviso e nao permite cadastrar nem editar', async () => {
    const inactiveInstrument: Instrument = { ...INSTRUMENT, ativo: false };
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [ACTIVITY_1],
      }),
    });
    renderSection(inactiveInstrument);

    expect(await screen.findByText('Oficina de Teatro — Turma A')).toBeInTheDocument();
    expect(
      screen.getByText('Projeto inativo: não recebe nem altera atividades.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Instrumento inativo: não recebe nem altera atividades.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nova atividade' })).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    );
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['Ver chamada']);
  });

  it('a chamada aparece no menu so a partir do dia da atividade', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({
        status: 200,
        body: [
          ACTIVITY_1,
          { ...ACTIVITY_1, id: 'futura', titulo: 'Ensaio futuro', data: '2999-01-01' },
        ],
      }),
    });
    renderSection();

    fireEvent.click(
      await screen.findByRole('button', { name: `Ações da atividade ${ACTIVITY_1.titulo}` }),
    );
    expect(await screen.findByRole('menuitem', { name: 'Fazer chamada' })).toHaveAttribute(
      'href',
      `/instrumentos/${INSTRUMENT.id}/projetos/${PROJECT.id}/atividades/${ACTIVITY_1.id}/chamada`,
    );
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Ações da atividade Ensaio futuro' }));
    await screen.findAllByRole('menuitem');
    expect(screen.queryByRole('menuitem', { name: 'Fazer chamada' })).not.toBeInTheDocument();
  });

  it('abre o dialogo de cadastro ao clicar em Nova atividade', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      [`GET /projects/${PROJECT.id}/activities`]: () => ({ status: 200, body: [] }),
      'GET /modalities': () => ({ status: 200, body: [] }),
      'GET /activities/eligible-responsibles': () => ({ status: 200, body: [] }),
      [`GET /projects/${PROJECT.id}/goals`]: () => ({ status: 200, body: [] }),
    });
    renderSection();

    await screen.findByText('Nenhuma atividade cadastrada neste projeto');
    const newBtn = screen.getAllByRole('button', { name: 'Nova atividade' })[0];
    fireEvent.click(newBtn);

    expect(await screen.findByRole('heading', { name: 'Cadastrar atividade' })).toBeInTheDocument();
  });
});
