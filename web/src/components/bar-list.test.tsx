import { cleanup, render, screen, within } from '@testing-library/react';
import { BarList, barWidth } from './bar-list';

describe('lista de barras', () => {
  afterEach(cleanup);

  it('mostra rotulo e valor em texto, com a barra so decorativa', () => {
    render(
      <BarList
        label="Participação por modalidade"
        items={[
          { id: 'a', label: 'Oficina', value: 30, text: '30 pessoas' },
          { id: 'b', label: 'Evento', value: 15, text: '15 pessoas', tone: 'chart-2' },
        ]}
      />,
    );

    const items = within(screen.getByRole('list', { name: 'Participação por modalidade' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(items).toEqual(['Oficina30 pessoas', 'Evento15 pessoas']);
    const bars = document.querySelectorAll('[aria-hidden="true"] > span');
    expect((bars[0] as HTMLElement).style.width).toBe('100%');
    expect((bars[1] as HTMLElement).style.width).toBe('50%');
    expect(bars[1]).toHaveClass('bg-chart-2');
  });

  it('sem dados, mostra o vazio', () => {
    render(<BarList label="Vazio" items={[]} emptyText="Nenhuma atividade realizada ainda." />);
    expect(screen.getByText('Nenhuma atividade realizada ainda.')).toBeInTheDocument();
  });

  it('a barra usa a referencia propria, sem passar de 100%, e zero fica vazia', () => {
    expect(barWidth({ id: 'x', label: '', text: '', value: 12, max: 10 }, 50)).toBe(100);
    expect(barWidth({ id: 'x', label: '', text: '', value: 5, max: 10 }, 50)).toBe(50);
    expect(barWidth({ id: 'x', label: '', text: '', value: 0 }, 50)).toBe(0);
    expect(barWidth({ id: 'x', label: '', text: '', value: 1 }, 500)).toBe(2);
  });
});
