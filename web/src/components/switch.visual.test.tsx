import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Switch } from './switch';

describe.each([360, 1280])('chave liga-desliga em %i px', (width) => {
  it.each([
    [true, 'Aberta'],
    [false, 'Encerrada'],
  ])('ligada %s, a palavra %s aparece inteira ao lado da chave', async (checked, word) => {
    await page.viewport(width, 800);
    const screen = await render(
      <Switch
        label="Situação da inscrição"
        description="Encerrada, a página pública avisa que as inscrições terminaram."
        checked={checked}
        onWord="Aberta"
        offWord="Encerrada"
        onCheckedChange={() => {}}
      />,
    );
    const toggle = screen.getByRole('switch', { name: 'Situação da inscrição' });
    await expect.element(toggle).toHaveTextContent(word);

    const text = toggle.element().querySelector('[aria-hidden="true"]')!.firstElementChild!;
    const track = text.nextElementSibling!;
    expect(text.textContent).toBe(word);
    expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
    expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(
      track.getBoundingClientRect().left,
    );
  });
});
