import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clearLocalSession, signIn } from '@/auth/session';
import { useBreadcrumbs, type Crumb } from './breadcrumbs';
import { DashboardLayout } from './dashboard-layout';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/instrumentos/i-1/projetos/p-1/atividades/a-1/inscricao',
}));

const TRAIL: Crumb[] = [
  { label: 'Início', href: '/' },
  { label: 'Projetos', href: '/instrumentos' },
  {
    label: 'Edital · Secretaria de Cultura e Economia Criativa (fictícia, para demonstração)',
    href: '/instrumentos/i-1',
  },
  { label: 'Escola de carnaval do Setor (demonstração)', href: '/instrumentos/i-1/projetos/p-1' },
  { label: 'Oficina de percussão, 10/12', href: '/instrumentos/i-1/projetos/p-1#atividades' },
  { label: 'Inscrição' },
];

function RegistrationPage() {
  useBreadcrumbs(TRAIL);
  return <h1>Oficina de percussão</h1>;
}

describe.each([1280, 1100, 1099, 360])('trilha longa em %i px', (width) => {
  afterEach(() => {
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('cabe na barra superior sem alargar a pagina nem passar por baixo da conta', async () => {
    await page.viewport(width, 800);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const path = new URL(url).pathname;
        if (path.endsWith('/auth/login')) {
          return new Response(
            JSON.stringify({
              accessToken: 't',
              perfil: 'PRESIDENCIA_GESTAO',
              deveTrocarSenha: false,
            }),
          );
        }
        if (path.endsWith('/auth/session')) {
          return new Response(
            JSON.stringify({
              usuarioId: 'u-1',
              nome: 'Gestão Demonstração',
              perfil: 'PRESIDENCIA_GESTAO',
              setor: null,
              deveTrocarSenha: false,
            }),
          );
        }
        return new Response(JSON.stringify({ code: 'NOT_FOUND', message: path }), { status: 404 });
      }),
    );
    await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <DashboardLayout>
          <RegistrationPage />
        </DashboardLayout>
      </QueryClientProvider>,
    );

    const account = page.getByRole('button', { name: /, conta/ });
    await expect.element(account).toBeVisible();
    await expect
      .element(page.getByRole('navigation', { name: 'Trilha de navegação' }))
      .toHaveTextContent('Inscrição');

    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    const accountBox = account.element().getBoundingClientRect();
    expect(accountBox.right).toBeLessThanOrEqual(window.innerWidth);

    const trail = page.getByRole('navigation', { name: 'Trilha de navegação' }).element();
    const y = accountBox.top + accountBox.height / 2;
    const underTrail = [];
    for (let x = Math.ceil(trail.getBoundingClientRect().right); x < accountBox.left; x += 1) {
      const hit = document.elementFromPoint(x, y);
      if (hit && trail.contains(hit)) underTrail.push(x);
    }
    expect(underTrail).toEqual([]);
  });
});

function WideTabsPage() {
  useBreadcrumbs([{ label: 'Início', href: '/' }, { label: 'Projeto' }]);
  return (
    <div data-testid="abas" className="flex overflow-x-auto">
      <span className="w-[1100px] shrink-0">Visão geral · Metas · Atividades · Arquivos</span>
    </div>
  );
}

describe.each([768, 900, 1000, 1280])('faixa larga com o menu aberto em %i px', (width) => {
  afterEach(() => {
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('rola dentro da faixa e o conteudo ocupa a largura ao lado do menu', async () => {
    await page.viewport(width, 800);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const path = new URL(url).pathname;
        const body = path.endsWith('/auth/login')
          ? { accessToken: 't', perfil: 'PRESIDENCIA_GESTAO', deveTrocarSenha: false }
          : { usuarioId: 'u-1', nome: 'Gestão', perfil: 'PRESIDENCIA_GESTAO', setor: null };
        return new Response(JSON.stringify(body));
      }),
    );
    await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <DashboardLayout>
          <WideTabsPage />
        </DashboardLayout>
      </QueryClientProvider>,
    );

    await expect.element(page.getByTestId('abas')).toBeVisible();
    expect(document.querySelector('[data-slot="sidebar"][data-state="expanded"]')).not.toBeNull();
    const menuWidth = document
      .querySelector('[data-slot="sidebar-gap"]')!
      .getBoundingClientRect().width;
    expect(menuWidth).toBeGreaterThan(0);
    const main = document.querySelector('main[data-slot="sidebar-inset"]')!;
    expect(main.getBoundingClientRect().width).toBeCloseTo(window.innerWidth - menuWidth, 0);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    const tabs = page.getByTestId('abas').element();
    expect(tabs.scrollWidth).toBeGreaterThan(tabs.clientWidth);
  });
});

function ShortPage() {
  useBreadcrumbs([{ label: 'Início', href: '/' }, { label: 'Equipes' }]);
  return <div data-testid="conteudo" className="h-[650px] shrink-0" />;
}

describe.each([1280, 360])('pagina curta em %i px', (width) => {
  afterEach(() => {
    clearLocalSession();
    vi.unstubAllGlobals();
  });

  it('cabe na tela sem rolar o vazio do fim', async () => {
    await page.viewport(width, 800);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const path = new URL(url).pathname;
        const body = path.endsWith('/auth/login')
          ? { accessToken: 't', perfil: 'PRESIDENCIA_GESTAO', deveTrocarSenha: false }
          : { usuarioId: 'u-1', nome: 'Gestão', perfil: 'PRESIDENCIA_GESTAO', setor: null };
        return new Response(JSON.stringify(body));
      }),
    );
    await signIn('teste@instituto.org.br', 'senha-de-teste-longa');
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await render(
      <QueryClientProvider client={client}>
        <DashboardLayout>
          <ShortPage />
        </DashboardLayout>
      </QueryClientProvider>,
    );

    await expect.element(page.getByRole('button', { name: /, conta/ })).toBeVisible();
    expect(page.getByTestId('conteudo').element().getBoundingClientRect().height).toBe(650);
    expect(document.documentElement.scrollHeight).toBeLessThanOrEqual(window.innerHeight);
  });
});
