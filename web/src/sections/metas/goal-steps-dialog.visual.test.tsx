import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { Goal } from '@/types/metas';
import { GoalStepsDialog } from './goal-steps-dialog';

const GOAL = {
  id: '00000000-0000-4000-8000-000000000801',
  versao: 1,
  ordem: 1,
  numero: '1',
  metaPaiId: null,
  objetivo: 'Formar ritmistas e passistas jovens',
} as Goal;

describe.each([
  ['celular', 360, 800],
  ['desktop', 1280, 800],
])('colar etapas no %s', (device, width, height) => {
  it('texto sem linha com conteudo mostra a recusa', async () => {
    await page.viewport(width, height);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const screen = await render(
      <QueryClientProvider client={client}>
        <GoalStepsDialog
          open
          projectId="00000000-0000-4000-8000-000000000401"
          goal={GOAL}
          stepCount={0}
          onClose={() => undefined}
          onAdded={() => undefined}
        />
      </QueryClientProvider>,
    );

    await screen.getByLabelText('Etapas, uma por linha').fill('   ');
    await screen.getByRole('button', { name: 'Criar etapas' }).click();
    await expect
      .element(screen.getByRole('alert'))
      .toHaveTextContent('Cole ao menos uma linha com o texto da etapa.');
    await expect.element(screen.getByRole('dialog')).toMatchScreenshot(`colar-etapas-${device}`);
  });
});
