import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { MatrixTable, type MatrixColumn } from './matrix-table';

const COLUMNS: MatrixColumn[] = [
  { key: 'numero', label: 'Nº' },
  { key: 'descricao', label: 'Meta e etapa', wide: true },
  { key: 'indicador', label: 'Indicador', wide: true },
  { key: 'periodo', label: 'Período' },
];

describe('matriz no desktop', () => {
  it('a tabela larga rola dentro do cartao e nao alarga a pagina', async () => {
    await page.viewport(1280, 800);
    const screen = await render(
      <div data-testid="coluna" className="w-min">
        <h2>Plano</h2>
        <MatrixTable
          caption="Metas e etapas"
          columns={COLUMNS}
          groups={[
            {
              id: 'g1',
              title: 'Meta 1',
              rows: [
                {
                  id: 'r1',
                  cells: {
                    numero: '1.1',
                    descricao: 'Preparação do desfile de encerramento',
                    indicador: 'Alas formadas com frequência mínima de 70%',
                    periodo: '01/03/2026 a 31/03/2026',
                  },
                },
              ],
            },
          ]}
        />
      </div>,
    );

    await expect.element(screen.getByRole('heading', { name: 'Plano' })).toBeVisible();
    await expect.element(screen.getByRole('table')).toBeVisible();
    expect(screen.getByTestId('coluna').element().getBoundingClientRect().width).toBeLessThan(200);
  });
});
