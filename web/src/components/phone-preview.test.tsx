import { cleanup, render, screen } from '@testing-library/react';
import { PhonePreview } from './phone-preview';

describe('previa em moldura de celular', () => {
  afterEach(cleanup);

  it('fica numa regiao rotulada que recebe foco, com o conteudo inerte', () => {
    render(
      <PhonePreview label="Prévia da página pública">
        <button type="button">Enviar inscrição</button>
      </PhonePreview>,
    );

    const region = screen.getByRole('region', { name: 'Prévia da página pública' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(screen.getByText('Enviar inscrição').parentElement).toHaveAttribute('inert');
  });
});
