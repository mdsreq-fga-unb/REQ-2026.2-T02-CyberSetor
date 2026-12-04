import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import type { Activity } from '@/types/atividades';
import type { Instrument } from '@/types/instrumentos';
import type { Project } from '@/types/projetos';
import { ProjectActivitiesSection } from './project-activities-section';

const INSTRUMENT = { id: 'i1', ativo: true } as Instrument;
const PROJECT = {
  id: 'p1',
  instrumentoId: 'i1',
  codigo: 'PRJ-01',
  inicio: '2026-03-09',
  fim: '2027-01-01',
} as Project;

const ACTIVITIES: Activity[] = [
  {
    id: 'a1',
    versao: 1,
    projetoId: PROJECT.id,
    titulo: 'Ensaio aberto na praça',
    modalidade: { id: 'm1', nome: 'Ensaio aberto', ativo: true },
    responsavel: { id: 'r1', nome: 'Núcleo Demonstração', ativo: true },
    data: '2026-12-14',
    horaInicio: '10:00',
    horaFim: '12:00',
    cargaHorariaMinutos: 120,
    local: 'Setor Comercial Sul',
    inscricao: { aberta: true, vagas: 20, inscritos: 0, emEspera: 3 },
    metas: [],
  },
];

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200 });
}

describe.each([
  ['celular', 360],
  ['desktop', 1280],
])('lista das atividades no %s', (device, width) => {
  beforeEach(async () => {
    await page.viewport(width, 800);
    window.localStorage.setItem('cybersetor-atividades-visao', 'LISTA');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('/auth/login')
          ? json({ accessToken: 't', perfil: 'PRESIDENCIA_GESTAO', deveTrocarSenha: false })
          : json(ACTIVITIES),
      ),
    );
    await signIn('gestao@instituto.org.br', 'senha-de-teste-longa');
  });

  afterEach(() => {
    window.localStorage.removeItem('cybersetor-atividades-visao');
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('a tabela cabe no cartao, sem rolagem lateral', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const screen = await render(
      <QueryClientProvider client={client}>
        <main className="flex flex-col gap-6 p-4 md:p-6">
          <ProjectActivitiesSection instrument={INSTRUMENT} project={PROJECT} goals={[]} />
        </main>
      </QueryClientProvider>,
    );

    await expect
      .element(screen.getByRole('button', { name: 'Ações da atividade Ensaio aberto na praça' }))
      .toBeVisible();
    const frame = screen.getByRole('table').element().parentElement!;
    expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
  });
});
