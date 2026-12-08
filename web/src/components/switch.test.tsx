import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Switch } from './switch';

describe('chave liga-desliga', () => {
  afterEach(cleanup);

  it('tem papel de chave, nome pelo rotulo, descricao e a palavra de estado', () => {
    const onChange = vi.fn();
    render(
      <Switch
        label="Obrigatória"
        description="Quem se inscreve precisa responder."
        checked={false}
        onCheckedChange={onChange}
      />,
    );

    const toggle = screen.getByRole('switch', { name: 'Obrigatória' });
    expect(toggle).not.toBeChecked();
    expect(toggle).toHaveAccessibleDescription('Quem se inscreve precisa responder.');
    expect(toggle).toHaveTextContent('Não');
    expect(toggle).toHaveClass('min-h-12');

    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('ligada mostra a palavra escolhida e, desativada, nao muda', () => {
    const onChange = vi.fn();
    render(
      <Switch
        label="Situação da inscrição"
        checked
        disabled
        onWord="Aberta"
        offWord="Encerrada"
        onCheckedChange={onChange}
      />,
    );

    const toggle = screen.getByRole('switch', { name: 'Situação da inscrição' });
    expect(toggle).toBeChecked();
    expect(toggle).toHaveTextContent('Aberta');
    fireEvent.click(toggle);
    expect(onChange).not.toHaveBeenCalled();
  });
});
