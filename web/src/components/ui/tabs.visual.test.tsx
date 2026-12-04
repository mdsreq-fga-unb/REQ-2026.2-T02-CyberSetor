import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Tabs, TabsList, TabsTab } from './tabs';

const NAMES = [
  'Visão geral',
  'Metas',
  'Atividades',
  'Arquivos',
  'Relatórios',
  'Indicadores',
  'Plano de trabalho',
  'Prazos',
];

function outerRing(tab: HTMLElement): { spread: number; inset: boolean } | undefined {
  const layers = getComputedStyle(tab).boxShadow.split(/,(?![^(]*\))/);
  return layers
    .map((layer) => {
      const lengths = [...layer.matchAll(/(-?[\d.]+)px/g)].map((match) => Number(match[1]));
      const transparent = /rgba\(0, 0, 0, 0\)/.test(layer);
      return { spread: transparent ? 0 : (lengths[3] ?? 0), inset: /inset/.test(layer) };
    })
    .find((layer) => layer.spread > 0);
}

describe.each([
  [900, 596],
  [1280, 976],
])('faixa de abas em %i px', (width, strip) => {
  it('o anel de foco da ultima aba fica inteiro dentro da faixa', async () => {
    await page.viewport(width, 800);
    await render(
      <div style={{ width: strip }}>
        <button type="button">Voltar</button>
        <Tabs defaultValue={NAMES[0]}>
          <TabsList>
            {NAMES.map((name) => (
              <TabsTab key={name} value={name}>
                {name}
              </TabsTab>
            ))}
          </TabsList>
        </Tabs>
      </div>,
    );

    (page.getByRole('button', { name: 'Voltar' }).element() as HTMLElement).focus();
    await userEvent.keyboard('{Tab}');
    await userEvent.keyboard('{End}');
    const last = page.getByRole('tab', { name: 'Prazos' }).element() as HTMLElement;
    await expect.poll(() => document.activeElement).toBe(last);

    const ring = outerRing(last);
    expect(ring?.spread).toBeGreaterThan(0);
    const reach = ring?.inset ? 0 : (ring?.spread ?? 0);
    const list = last.closest('[role="tablist"]') as HTMLElement;
    const box = list.getBoundingClientRect();
    const clip = {
      left: box.left + list.clientLeft,
      top: box.top + list.clientTop,
      right: box.left + list.clientLeft + list.clientWidth,
      bottom: box.top + list.clientTop + list.clientHeight,
    };
    const tab = last.getBoundingClientRect();
    expect(tab.left - reach).toBeGreaterThanOrEqual(clip.left - 0.5);
    expect(tab.top - reach).toBeGreaterThanOrEqual(clip.top - 0.5);
    expect(tab.right + reach).toBeLessThanOrEqual(clip.right + 0.5);
    expect(tab.bottom + reach).toBeLessThanOrEqual(clip.bottom + 0.5);
  });
});
