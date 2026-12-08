import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Dialog, DialogContent, DialogTitle } from './dialog';
import { Toaster, toast } from './toast';

describe.each([1280, 360])('aviso sobre o diálogo em %i px', (width) => {
  it('fica acima do fundo desfocado e continua anunciado', async () => {
    await page.viewport(width, 800);
    await render(
      <Toaster>
        <Dialog open>
          <DialogContent>
            <DialogTitle>Comprovações</DialogTitle>
          </DialogContent>
        </Dialog>
      </Toaster>,
    );
    toast.add({ type: 'success', title: 'Arquivo removido' });

    const notice = page.getByText('Arquivo removido');
    await expect.element(notice).toBeVisible();

    const box = notice.element().getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    expect(hit && notice.element().closest('[data-slot="toast"]')?.contains(hit)).toBe(true);
    expect(notice.element().closest('[aria-hidden="true"], [inert]')).toBeNull();
  });
});
