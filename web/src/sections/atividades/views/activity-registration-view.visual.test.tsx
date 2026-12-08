import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Activity } from '@/types/atividades';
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
  inscricao: { aberta: true, vagas: 20, inscritos: 13, emEspera: 4 },
  metas: [],
};

const REGISTRATION: Registration = {
  atividadeId: ACTIVITY.id,
  versao: 3,
  aberta: true,
  vagas: 20,
  camposMinimos: ['NOME', 'TELEFONE', 'DATA_NASCIMENTO', 'CONSENTIMENTOS'],
  camposAdicionais: ['EMAIL'],
  campoDuplicidade: 'EMAIL',
  confirmacaoPelaEquipe: true,
  listaEspera: true,
  promocaoAutomatica: true,
  termoCompromisso: 'Chegar no horário e avisar quando faltar.',
  apresentacao: 'Oficina de percussão para jovens de 12 a 18 anos. Traga uma garrafa de água.',
  prazoInscricao: '2026-12-05',
  prazoHora: '18:00',
  contatoWhatsapp: '61999998888',
  codigoPublico: 'codigoA01',
  linkPublico: '/inscrever/codigoA01',
};

const PEOPLE: RegistrationList = {
  confirmacaoPelaEquipe: true,
  vagas: 20,
  confirmadas: 1,
  emEspera: 1,
  canceladas: 0,
  inscricoes: [
    {
      id: 'i1',
      participanteId: 'p1',
      nome: 'Ana Souza',
      idade: 16,
      menor: true,
      telefone: '61999998888',
      email: null,
      situacao: 'CONFIRMADA',
      posicaoEspera: null,
      inscritoEm: '2026-11-20T13:00:00.000Z',
      autorizaComunicados: true,
      autorizaImagem: false,
      comunicadosRevogacao: null,
      imagemRevogacao: null,
      responsavelNome: 'Carla Souza',
      responsavelTelefone: '61988887777',
      cancelamento: null,
      cadastroExistente: null,
      contatoEm: null,
    },
    {
      id: 'i2',
      participanteId: 'p2',
      nome: 'Bruno Lima',
      idade: 17,
      menor: true,
      telefone: '61977776666',
      email: null,
      situacao: 'LISTA_ESPERA',
      posicaoEspera: 1,
      inscritoEm: '2026-11-21T13:00:00.000Z',
      autorizaComunicados: false,
      autorizaImagem: false,
      comunicadosRevogacao: null,
      imagemRevogacao: null,
      responsavelNome: null,
      responsavelTelefone: null,
      cancelamento: null,
      cadastroExistente: 'EMAIL',
      contatoEm: null,
    },
  ],
};

const PUBLISHED = {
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
  aviso: { versao: 'v1', texto: 'O Instituto usa os dados só para a inscrição e o contato.' },
  termo: { versao: 't1', texto: REGISTRATION.termoCompromisso },
  apresentacao: REGISTRATION.apresentacao,
  prazoInscricao: REGISTRATION.prazoInscricao,
  prazoHora: REGISTRATION.prazoHora,
  contatoWhatsapp: REGISTRATION.contatoWhatsapp,
};

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

function routeOf(path: string, perfil: string, people = PEOPLE): unknown {
  if (path.endsWith('/auth/login')) {
    return { accessToken: 't', perfil, deveTrocarSenha: false };
  }
  if (path.endsWith(`/instruments/${INSTRUMENT.id}`)) return INSTRUMENT;
  if (path.endsWith(`/instruments/${INSTRUMENT.id}/projects`)) return [PROJECT];
  if (path.endsWith(`/projects/${PROJECT.id}`)) return PROJECT;
  if (path.endsWith('/activities')) return [ACTIVITY];
  if (path.endsWith('/registration')) return REGISTRATION;
  if (path.endsWith('/registration/questions')) return [];
  if (path.endsWith('/registrations')) return people;
  if (path.includes('/public/registrations/')) return PUBLISHED;
  return {};
}

async function show(perfil: string, hash: string, people = PEOPLE) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => json(routeOf(new URL(url).pathname, perfil, people))),
  );
  await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
  window.history.replaceState(null, '', hash ? `/#${hash}` : '/');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await render(
    <QueryClientProvider client={client}>
      <main className="flex flex-col gap-6 p-4 md:p-6">
        <ActivityRegistrationView
          instrumentId={INSTRUMENT.id}
          projectId={PROJECT.id}
          activityId={ACTIVITY.id}
        />
      </main>
    </QueryClientProvider>,
  );
}

describe.each([
  ['celular', 360, 900],
  ['desktop', 1280, 900],
])('inscricao da atividade no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T15:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    clearLocalSession();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('configurar inscricao com a previa da pagina publica', async () => {
    await show('PRESIDENCIA_GESTAO', '');

    await expect.element(page.getByLabelText('Texto de apresentação')).toBeVisible();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`configurar-${device}`);
  });

  it('inscritos com os totais e a barra de vagas', async () => {
    await show('NUCLEO_PEDAGOGICO', 'inscritos');

    await expect.element(page.getByText('Bruno Lima')).toBeVisible();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`inscritos-${device}`);
  });

  it('a ultima pessoa inscrita sobe acima do aviso no fim da pagina', async () => {
    const [ana] = PEOPLE.inscricoes;
    const inscricoes = Array.from({ length: 20 }, (_, index) => ({
      ...ana,
      id: `i${index + 1}`,
      participanteId: `p${index + 1}`,
      nome: `Pessoa ${index + 1}`,
    }));
    await show('NUCLEO_PEDAGOGICO', 'inscritos', {
      ...PEOPLE,
      confirmadas: inscricoes.length,
      emEspera: 0,
      inscricoes,
    });

    await expect
      .element(page.getByRole('button', { name: 'Ações de Pessoa 20' }))
      .toBeInTheDocument();
    const last = [...document.querySelectorAll('button[aria-label^="Ações de Pessoa"]')].at(-1)!;
    window.scrollTo(0, document.documentElement.scrollHeight);
    expect(window.scrollY).toBeGreaterThan(0);
    const row = last.closest('tr') ?? last.closest('li')!;
    expect(window.innerHeight - row.getBoundingClientRect().bottom).toBeGreaterThanOrEqual(96);
    window.scrollTo(0, 0);
  });

  it('pagina publica na moldura de celular', async () => {
    await show('NUCLEO_PEDAGOGICO', 'pagina-publica');

    await expect
      .element(page.getByText('O Instituto usa os dados só para a inscrição e o contato.'))
      .toBeInTheDocument();
    await expect.element(page.getByRole('main')).toMatchScreenshot(`pagina-publica-${device}`);
  });
});
