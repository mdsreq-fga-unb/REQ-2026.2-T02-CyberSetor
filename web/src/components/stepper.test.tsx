import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Stepper } from './stepper';

const STEPS = [
  { label: 'Período', description: 'Outubro de 2026' },
  { label: 'Conferir' },
  { label: 'Justificar' },
  { label: 'Emitir' },
];

describe('passos de um fluxo', () => {
  afterEach(cleanup);

  it('marca o passo atual e os concluidos, e so deixa escolher os liberados', () => {
    const onSelect = vi.fn();
    render(
      <Stepper
        label="Passos do relatório"
        steps={STEPS}
        current={1}
        onSelect={onSelect}
        canSelect={(index) => index <= 2}
      />,
    );

    const list = screen.getByRole('list', { name: 'Passos do relatório' });
    const items = within(list).getAllByRole('listitem');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[0]).toHaveTextContent('Período (concluído)');
    expect(items[0]).toHaveTextContent('Outubro de 2026');

    expect(within(items[1]).queryByRole('button')).toBeNull();
    expect(within(items[3]).queryByRole('button')).toBeNull();
    fireEvent.click(within(items[2]).getByRole('button', { name: /Justificar/ }));
    fireEvent.click(within(items[0]).getByRole('button', { name: /Período/ }));
    expect(onSelect.mock.calls).toEqual([[2], [0]]);
  });

  it('sem onSelect os passos sao so indicacao', () => {
    render(<Stepper label="Passos" steps={STEPS} current={0} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
