import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CheckList } from './check-list';
import { DefinitionList } from './definition-list';
import { DetailLayout, DetailPanel } from './detail-panel';

function Content() {
  return (
    <div className="flex flex-col gap-5">
      <p>Oficinas de dança contemporânea com 120 participantes</p>
      <p className="flex flex-wrap items-center gap-2">
        <Badge variant="warning">Atenção</Badge>
        <span className="text-muted-foreground">vence em 17 dias e falta comprovação</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline">Encaminhar para equipe</Button>
        <Button variant="outline">Registrar resultado</Button>
      </div>
      <DefinitionList
        items={[
          { label: 'Indicador', value: 'Participantes com frequência mínima de 70%', wide: true },
          { label: 'Planejado', value: '120 participantes' },
          { label: 'Período', value: '05/01/2026 a 30/06/2026' },
          { label: 'Equipe', value: 'Coordenação Pedagógica' },
          { label: 'Responsável', value: null },
        ]}
      />
      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">Meios de aferição</h3>
        <p className="font-medium text-warning-strong">
          Falta: comprovação de Oficina de abertura, de 01/03/2026.
        </p>
        <CheckList
          label="Meios de aferição da meta 1"
          items={[
            {
              id: 'lista',
              label: 'Listas de presença',
              done: false,
              missing: true,
              note: 'falta: já houve atividade e nada chegou',
            },
            { id: 'fotos', label: 'Relatório fotográfico', done: true },
          ]}
        />
      </section>
    </div>
  );
}

describe.each([
  ['celular', 360, 1400],
  ['desktop', 1280, 1000],
])('painel de detalhe no %s', (device, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
  });

  it('meta aberta ao lado da lista ou em tela cheia', async () => {
    const screen = await render(
      <div data-testid="frame" className="bg-background p-4 text-foreground">
        <DetailLayout
          panel={
            <DetailPanel
              open
              label="Meta 1"
              title="Promover a formação artística de jovens"
              onClose={() => undefined}
            >
              <Content />
            </DetailPanel>
          }
        >
          <ul className="divide-y rounded-lg border">
            {['1 · Promover a formação artística de jovens', '2 · Divulgar as apresentações'].map(
              (item) => (
                <li key={item} className="px-4 py-3 font-medium">
                  {item}
                </li>
              ),
            )}
          </ul>
        </DetailLayout>
      </div>,
    );

    await expect
      .element(screen.getByRole('heading', { name: 'Promover a formação artística de jovens' }))
      .toBeVisible();
    const target = width >= 1100 ? screen.getByTestId('frame') : screen.getByRole('dialog');
    await expect.element(target).toMatchScreenshot(`painel-${device}`);
  });

  it('o rotulo, o titulo e o botao ficam no mesmo lugar com o conteudo rolado', async () => {
    await page.viewport(width, 500);
    const screen = await render(
      <DetailLayout
        panel={
          <DetailPanel
            open
            label="Meta 1"
            title="Promover a formação artística"
            onClose={() => undefined}
          >
            <Content />
            <Content />
          </DetailPanel>
        }
      >
        <p>Lista</p>
      </DetailLayout>,
    );
    const heading = screen.getByRole('heading', { name: 'Promover a formação artística' });
    await expect.element(heading).toBeVisible();
    const control = screen.getByRole('button', { name: width >= 1100 ? 'Fechar' : 'Voltar' });
    const tops = () => [
      heading.element().getBoundingClientRect().top,
      control.element().getBoundingClientRect().top,
    ];
    const before = tops();
    const body = heading.element().closest('[role=dialog],aside')?.lastElementChild as HTMLElement;
    body.scrollTop = body.scrollHeight;
    expect(body.scrollTop).toBeGreaterThan(0);
    expect(tops()).toEqual(before);
    expect(heading.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(innerHeight);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(innerWidth);
  });
});
