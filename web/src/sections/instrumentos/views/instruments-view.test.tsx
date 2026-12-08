import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { clearLocalSession, signIn } from '@/auth/session';
import { Toaster } from '@/components/ui/toast';
import type { Instrument } from '@/types/instrumentos';
import { InstrumentsView } from './instruments-view';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const EMENDA: Instrument = {
  id: '00000000-0000-4000-8000-000000000101',
  versao: 3,
  tipo: 'EMENDA',
  nome: 'Escola Carnavalesca',
  codigo: 'INS 061',
  numeroInstrumento: null,
  orgaoConcedente: 'Secretaria de Cultura',
  numeroProcesso: '00150-1/2026',
  valorGlobal: '150000.50',
  dataCelebracao: '2026-03-10',
  vigenciaInicio: '2026-04-01',
  vigenciaFim: '2027-03-31',
  ativo: true,
  documentoFormalEm: null,
  situacao: 'EM_EXECUCAO',
  situacaoObservacao: null,
  situacaoPrevisao: null,
  situacaoDesde: '2026-11-10T15:00:00.000Z',
};

type Route = (body: unknown) => { status: number; body?: unknown };

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

async function signedInAs(perfil: string, routes: Record<string, Route> = {}) {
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
      const result = route(body);
      return json(result.status, result.body);
    }),
  );
  await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
  return calls;
}

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Toaster>
        <InstrumentsView />
      </Toaster>
    </QueryClientProvider>,
  );
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('instrumentos', () => {
  afterEach(() => {
    cleanup();
    clearLocalSession();
    vi.unstubAllGlobals();
    push.mockClear();
    window.localStorage.clear();
  });

  it('lista numa tabela com valor em reais e vigencia em datas', async () => {
    const comDocumento: Instrument = {
      ...EMENDA,
      id: '00000000-0000-4000-8000-000000000102',
      nome: null,
      codigo: null,
      numeroProcesso: '00150-2/2026',
      documentoFormalEm: '2026-03-12T14:30:00.000Z',
      situacao: 'TRAVADO',
      situacaoPrevisao: '2026-12-15',
    };
    await signedInAs('ADMINISTRATIVO_FINANCEIRO', {
      'GET /instruments': () => ({ status: 200, body: [EMENDA, comDocumento] }),
    });
    renderView();

    await screen.findAllByText(/Secretaria de Cultura/);
    const table = screen.getByRole('table', {
      name: 'Projetos financiados do Instituto e os instrumentos que os celebram.',
    });
    const [, row, other] = within(table).getAllByRole('row');
    const [instrumento, valor, vigencia, situacao] = within(row).getAllByRole('cell');
    expect(instrumento).toHaveTextContent('Escola Carnavalesca');
    expect(instrumento).toHaveTextContent('INS 061 · Emenda parlamentar · Secretaria de Cultura');
    expect(instrumento).toHaveTextContent('Processo SEI 00150-1/2026');
    expect(valor).toHaveTextContent('R$ 150.000,50');
    expect(vigencia).toHaveTextContent('01/04/2026 a 31/03/2027');
    expect(situacao).toHaveTextContent('Em execuçãodesde 10/11Sem documento formal');
    const [otherName, , , otherSituation] = within(other).getAllByRole('cell');
    expect(otherName).toHaveTextContent('Emenda parlamentar · Secretaria de Cultura');
    expect(otherSituation).toHaveTextContent(/^Travadodesde 10\/11 · previsão 15\/12\/2026$/);
  });

  it('perfil que so consulta nao cadastra nem edita, mas abre os projetos', async () => {
    await signedInAs('NUCLEO_PEDAGOGICO', {
      'GET /instruments': () => ({ status: 200, body: [EMENDA] }),
    });
    renderView();

    await screen.findAllByText(/Secretaria de Cultura/);
    expect(screen.queryByRole('button', { name: 'Novo projeto' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Escola Carnavalesca' })).toHaveAttribute(
      'href',
      `/instrumentos/${EMENDA.id}`,
    );

    fireEvent.click(screen.getByRole('button', { name: /Ações do projeto/ }));
    const menu = await screen.findByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Abrir projeto']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Abrir projeto' }));
    expect(push).toHaveBeenCalledWith(`/instrumentos/${EMENDA.id}`);
  });

  it('cadastra com o valor convertido, avisa processo repetido e abre o instrumento', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /instruments': () => ({ status: 200, body: [] }),
      'POST /instruments': () => ({
        status: 201,
        body: { instrumento: EMENDA, numeroProcessoRepetido: true },
      }),
    });
    renderView();

    await screen.findByText('Nenhum projeto cadastrado');
    fireEvent.click(screen.getAllByRole('button', { name: 'Novo projeto' })[0]);
    fill('Nome', '  Escola Carnavalesca ');
    fill('Código do Instituto', 'INS 061');
    fill('Tipo de instrumento', 'EMENDA');
    fill('Órgão concedente', 'Secretaria de Cultura');
    fill('Processo SEI', '00150-1/2026');
    fill('Valor global', '150.000,50');
    fill('Data de celebração', '2026-03-10');
    fill('Início da vigência', '2026-04-01');
    fill('Fim da vigência', '2027-03-31');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar projeto' }));

    expect(
      await screen.findByText(
        'Outro projeto já usa o processo SEI 00150-1/2026. Agora anexe o documento formal que o celebra.',
      ),
    ).toBeInTheDocument();
    expect(push).toHaveBeenCalledWith(`/instrumentos/${EMENDA.id}`);
    expect(calls.find((call) => call.key === 'POST /instruments')?.body).toEqual({
      nome: 'Escola Carnavalesca',
      codigo: 'INS 061',
      numeroInstrumento: null,
      tipo: 'EMENDA',
      orgaoConcedente: 'Secretaria de Cultura',
      numeroProcesso: '00150-1/2026',
      valorGlobal: '150000.50',
      dataCelebracao: '2026-03-10',
      vigenciaInicio: '2026-04-01',
      vigenciaFim: '2027-03-31',
    });
  });

  it('codigo repetido volta ao campo com texto fixo', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /instruments': () => ({ status: 200, body: [] }),
      'POST /instruments': () => ({
        status: 409,
        body: { code: 'INSTRUMENT_CODE_TAKEN', message: 'Outro instrumento já usa este código.' },
      }),
    });
    renderView();

    await screen.findByText('Nenhum projeto cadastrado');
    fireEvent.click(screen.getAllByRole('button', { name: 'Novo projeto' })[0]);
    fill('Nome', 'Escola Carnavalesca');
    fill('Código do Instituto', 'INS 061');
    fill('Tipo de instrumento', 'EMENDA');
    fill('Órgão concedente', 'Secretaria de Cultura');
    fill('Processo SEI', '00150-1/2026');
    fill('Valor global', '150.000,50');
    fill('Data de celebração', '2026-03-10');
    fill('Início da vigência', '2026-04-01');
    fill('Fim da vigência', '2027-03-31');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar projeto' }));

    expect(
      await screen.findByText('Já existe um projeto com este código. Informe outro código.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Outro instrumento já usa este código.')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Código do Instituto')).toHaveAttribute('aria-invalid', 'true');
  });

  it('sem instrumentos, mostra o estado vazio com a acao de cadastro', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /instruments': () => ({ status: 200, body: [] }),
    });
    renderView();

    expect(await screen.findByText('Nenhum projeto cadastrado')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Novo projeto' })).toHaveLength(2);
  });

  it('vigencia invertida e valor invalido nao chamam a API', async () => {
    const calls = await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /instruments': () => ({ status: 200, body: [] }),
    });
    renderView();

    await screen.findByText('Nenhum projeto cadastrado');
    fireEvent.click(screen.getAllByRole('button', { name: 'Novo projeto' })[0]);
    fill('Valor global', '0');
    fill('Início da vigência', '2027-01-01');
    fill('Fim da vigência', '2026-01-01');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar projeto' }));

    expect(
      await screen.findByText('O fim da vigência não pode ser anterior ao início.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Informe um valor maior que zero.')).toBeInTheDocument();
    expect(calls.some((call) => call.key === 'POST /instruments')).toBe(false);
  });

  it('perfil sem consulta recebe o aviso na primeira recusa da API', async () => {
    const calls = await signedInAs('CONCEDENTE_AUDITORIA', {
      'GET /instruments': () => ({
        status: 403,
        body: { code: 'FORBIDDEN', message: 'Acesso negado.' },
      }),
    });
    renderView();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'O seu perfil não consulta projetos.',
    );
    expect(calls.filter((call) => call.key === 'GET /instruments')).toHaveLength(1);
  });

  it('valor global aparece em reais enquanto se digita', async () => {
    await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /instruments': () => ({ status: 200, body: [] }),
    });
    renderView();

    await screen.findByText('Nenhum projeto cadastrado');
    fireEvent.click(screen.getAllByRole('button', { name: 'Novo projeto' })[0]);
    fill('Valor global', '150000,5');
    expect(screen.getByLabelText('Valor global')).toHaveValue('R$ 150.000,50');
  });

  it('depois de um conflito, mostra a versao atual e salva com ela', async () => {
    let lista = [EMENDA];
    const patches: unknown[] = [];
    const patchPath = ['PATCH /instruments', EMENDA.id].join('/');
    await signedInAs('PRESIDENCIA_GESTAO', {
      'GET /instruments': () => ({ status: 200, body: lista }),
      [patchPath]: (body) => {
        patches.push(body);
        if (patches.length === 1) {
          lista = [{ ...EMENDA, versao: 4, orgaoConcedente: 'Secretaria de Cultura do DF' }];
          return {
            status: 409,
            body: {
              code: 'VERSION_CONFLICT',
              message: 'O instrumento foi alterado por outra pessoa. Recarregue e tente de novo.',
            },
          };
        }
        return { status: 200, body: { instrumento: lista[0], numeroProcessoRepetido: false } };
      },
    });
    renderView();

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Ações do projeto Escola Carnavalesca',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Editar projeto' }));
    expect(await screen.findByLabelText('Valor global')).toHaveValue('R$ 150.000,50');
    fill('Fim da vigência', '2027-06-30');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar projeto' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Outra pessoa alterou');
    expect(screen.getByLabelText('Órgão concedente')).toHaveValue('Secretaria de Cultura do DF');
    expect(screen.getByLabelText('Fim da vigência')).toHaveValue('2027-03-31');

    fill('Fim da vigência', '2027-06-30');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar projeto' }));

    expect(await screen.findByText('Projeto salvo')).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(patches[0]).toMatchObject({ versao: 3, vigenciaFim: '2027-06-30' });
    expect(patches[1]).toMatchObject({
      versao: 4,
      vigenciaFim: '2027-06-30',
      orgaoConcedente: 'Secretaria de Cultura do DF',
      valorGlobal: '150000.50',
    });
  });

  it('presidencia e administracao mudam a situacao pelo menu da linha', async () => {
    let lista = [EMENDA];
    const calls = await signedInAs('ADMINISTRACAO_SISTEMA', {
      'GET /instruments': () => ({ status: 200, body: lista }),
      [`PATCH /instruments/${EMENDA.id}/situation`]: () => {
        lista = [{ ...EMENDA, versao: 4, situacao: 'TRAVADO', situacaoPrevisao: '2026-12-15' }];
        return { status: 200, body: lista[0] };
      },
    });
    renderView();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Ações do projeto Escola Carnavalesca' }),
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Mudar situação' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mudar situação' });
    fireEvent.change(within(dialog).getByLabelText('Situação'), { target: { value: 'TRAVADO' } });
    fireEvent.change(within(dialog).getByLabelText('Observação'), {
      target: { value: '  Aguardando parecer  ' },
    });
    fireEvent.change(within(dialog).getByLabelText('Previsão'), {
      target: { value: '2026-12-15' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar situação' }));

    expect(await screen.findByText('Situação atualizada')).toBeInTheDocument();
    expect(calls.find((call) => call.key.endsWith('/situation'))?.body).toEqual({
      situacao: 'TRAVADO',
      observacao: 'Aguardando parecer',
      previsao: '2026-12-15',
      versao: 3,
    });
    const table = screen.getByRole('table');
    expect((await within(table).findAllByText('Travado')).length).toBeGreaterThan(0);
  });

  it.each(['NUCLEO_PEDAGOGICO', 'ADMINISTRATIVO_FINANCEIRO'])(
    'o perfil %s nao muda a situacao',
    async (perfil) => {
      await signedInAs(perfil, { 'GET /instruments': () => ({ status: 200, body: [EMENDA] }) });
      renderView();

      fireEvent.click(await screen.findByRole('button', { name: /Ações do projeto/ }));
      const menu = await screen.findByRole('menu');
      expect(within(menu).queryByRole('menuitem', { name: 'Mudar situação' })).toBeNull();
    },
  );

  describe('captacao', () => {
    const APLICADO: Instrument = {
      ...EMENDA,
      id: '00000000-0000-4000-8000-000000000109',
      nome: 'Oficinas de verão',
      codigo: 'INS 070',
      situacao: 'APLICADO',
    };

    it('filtra os projetos em captacao e em execucao, e lembra o filtro', async () => {
      await signedInAs('PRESIDENCIA_GESTAO', {
        'GET /instruments': () => ({ status: 200, body: [EMENDA, APLICADO] }),
      });
      renderView();

      const filters = await screen.findByRole('group', { name: 'Filtro dos projetos' });
      fireEvent.click(within(filters).getByRole('button', { name: 'Em captação' }));
      const table = screen.getByRole('table');
      expect(within(table).getByText('Oficinas de verão')).toBeInTheDocument();
      expect(within(table).queryByText('Escola Carnavalesca')).not.toBeInTheDocument();
      expect(window.localStorage.getItem('cybersetor-projetos-filtro')).toBe('CAPTACAO');

      fireEvent.click(within(filters).getByRole('button', { name: 'Em execução' }));
      expect(within(table).getByText('Escola Carnavalesca')).toBeInTheDocument();
      expect(within(table).queryByText('Oficinas de verão')).not.toBeInTheDocument();
    });

    it('filtro sem projeto mostra o aviso e volta a todos', async () => {
      await signedInAs('PRESIDENCIA_GESTAO', {
        'GET /instruments': () => ({ status: 200, body: [EMENDA] }),
      });
      renderView();

      fireEvent.click(await screen.findByRole('button', { name: 'Em captação' }));
      expect(screen.getByText('Nenhum projeto neste filtro')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Ver todos os projetos' }));
      expect(await screen.findByRole('table')).toBeInTheDocument();
    });

    it('a captacao cadastra e muda a situacao, sem abrir o projeto', async () => {
      const calls = await signedInAs('CAPTACAO', {
        'GET /instruments': () => ({ status: 200, body: [APLICADO] }),
        [`PATCH /instruments/${APLICADO.id}/situation`]: () => ({
          status: 200,
          body: { ...APLICADO, situacao: 'APROVADO' },
        }),
      });
      renderView();

      expect(await screen.findByRole('button', { name: 'Novo projeto' })).toBeInTheDocument();
      fireEvent.click(await screen.findByRole('button', { name: /Ações do projeto/ }));
      expect(screen.queryByRole('link', { name: 'Oficinas de verão' })).not.toBeInTheDocument();
      const menu = await screen.findByRole('menu');
      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map((item) => item.textContent),
      ).toEqual(['Mudar situação']);
      fireEvent.click(within(menu).getByRole('menuitem', { name: 'Mudar situação' }));
      const dialog = await screen.findByRole('dialog', { name: 'Mudar situação' });
      expect(
        within(dialog)
          .getAllByRole('option')
          .map((option) => option.textContent),
      ).toEqual([
        'Aplicado',
        'Aprovado',
        'Conta aberta',
        'Aguardando recurso',
        'Em execução',
        'Travado',
      ]);
      fireEvent.change(within(dialog).getByLabelText('Situação'), {
        target: { value: 'APROVADO' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar situação' }));
      expect(await screen.findByText('Situação atualizada')).toBeInTheDocument();
      expect(calls.find((call) => call.key.endsWith('/situation'))?.body).toMatchObject({
        situacao: 'APROVADO',
      });
    });
  });
});
