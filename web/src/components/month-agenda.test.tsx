import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MonthAgenda, monthLabel, monthWeeks, shiftMonth, type AgendaItem } from './month-agenda';

const ITEMS: AgendaItem[] = [
  { id: 'a', date: '2026-11-10', title: 'Oficina de teatro', detail: '9h · Galpão', href: '/a' },
  { id: 'b', date: '2026-11-30', title: 'Ensaio aberto', detail: 'Praça Central' },
  { id: 'c', date: '2026-12-02', title: 'Mostra final' },
];

describe('agenda do mes', () => {
  afterEach(cleanup);

  it('monta as semanas de domingo a sabado com os dias de fora vazios', () => {
    const weeks = monthWeeks('2026-11');
    expect(weeks).toHaveLength(5);
    expect(weeks[0][0]).toBe('2026-11-01');
    expect(weeks[4]).toEqual(['2026-11-29', '2026-11-30', null, null, null, null, null]);

    const february = monthWeeks('2026-02');
    expect(february.flat().filter(Boolean)).toHaveLength(28);
    expect(february.every((week) => week.length === 7)).toBe(true);
  });

  it('anda pelos meses atravessando o ano e escreve o nome do mes', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(monthLabel('2026-03')).toBe('março de 2026');
  });

  it('mostra os itens do mes, marca hoje e troca de mes', () => {
    render(<MonthAgenda items={ITEMS} today="2026-11-30" label="Agenda" />);

    expect(screen.getByRole('heading', { name: /Novembro de 2026/ })).toBeInTheDocument();
    const grid = screen.getByRole('table', { name: 'Novembro de 2026' });
    expect(within(grid).getByRole('link', { name: /Oficina de teatro/ })).toHaveAttribute(
      'href',
      '/a',
    );
    expect(within(grid).getByText('(hoje)')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Segunda-feira, 30/11 (hoje)' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Mostra final')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Este mês' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(screen.getByRole('heading', { name: /Dezembro de 2026/ })).toBeInTheDocument();
    expect(screen.getAllByText('Mostra final').length).toBeGreaterThan(0);
    expect(screen.queryByText('Oficina de teatro')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Este mês' }));
    expect(screen.getByRole('heading', { name: /Novembro de 2026/ })).toBeInTheDocument();
  });

  it('avisa quando o mes nao tem item', () => {
    render(
      <MonthAgenda
        items={ITEMS}
        today="2026-11-30"
        initialMonth="2027-03"
        label="Agenda"
        emptyText={(month) => `Nenhuma atividade em ${month}.`}
      />,
    );

    expect(screen.getByText('Nenhuma atividade em março de 2027.')).toBeInTheDocument();
  });
});
