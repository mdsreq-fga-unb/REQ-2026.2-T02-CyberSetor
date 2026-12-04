import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { PermissionChips } from './permission-chips';

const COLUMNS = [
  { id: 'GESTAO', label: 'Gestão' },
  { id: 'PEDAGOGICO', label: 'Pedagógico' },
];
const ROWS = [
  { id: 'NOMES', label: 'Nomes das pessoas', values: { GESTAO: true, PEDAGOGICO: false } },
];

describe('chaves de permissao por perfil', () => {
  afterEach(cleanup);

  it('uma chave por perfil, com o estado em palavra, que avisa a mudanca', () => {
    const onToggle = vi.fn();
    render(
      <PermissionChips
        label="O que cada perfil vê"
        rows={ROWS}
        columns={COLUMNS}
        editable
        onToggle={onToggle}
      />,
    );

    const row = within(screen.getByRole('list', { name: 'O que cada perfil vê' })).getByRole(
      'listitem',
    );
    const gestao = within(row).getByRole('switch', { name: 'Nomes das pessoas: Gestão' });
    const pedagogico = within(row).getByRole('switch', { name: 'Nomes das pessoas: Pedagógico' });
    expect(gestao).toBeChecked();
    expect(gestao).toHaveTextContent('Gestão: vê');
    expect(pedagogico).not.toBeChecked();
    expect(pedagogico).toHaveTextContent('Pedagógico: não vê');
    expect(pedagogico).toHaveClass('min-h-12');

    fireEvent.click(pedagogico);
    expect(onToggle).toHaveBeenCalledWith('NOMES', 'PEDAGOGICO', true);
  });

  it('sem edicao, mostra o texto sem chave; a gravacao em curso trava a chave sem tirar o foco dela', () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <PermissionChips label="Tabela" rows={ROWS} columns={COLUMNS} editable={false} />,
    );
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(screen.getByText('Pedagógico: não vê')).toBeInTheDocument();

    rerender(
      <PermissionChips
        label="Tabela"
        rows={ROWS}
        columns={COLUMNS}
        editable
        pending="NOMES:GESTAO"
        onToggle={onToggle}
      />,
    );
    const gestao = screen.getByRole('switch', { name: 'Nomes das pessoas: Gestão' });
    expect(gestao).toHaveAttribute('aria-disabled', 'true');
    expect(gestao).toBeEnabled();
    fireEvent.click(gestao);
    expect(onToggle).not.toHaveBeenCalled();
    const pedagogico = screen.getByRole('switch', { name: 'Nomes das pessoas: Pedagógico' });
    expect(pedagogico).not.toHaveAttribute('aria-disabled');
    fireEvent.click(pedagogico);
    expect(onToggle).toHaveBeenCalledWith('NOMES', 'PEDAGOGICO', true);
  });
});
