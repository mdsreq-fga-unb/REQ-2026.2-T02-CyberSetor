import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { AttendanceList, type AttendancePerson } from './attendance-list';

function Harness({ initial }: { initial: AttendancePerson[] }) {
  const [people, setPeople] = useState(initial);
  const [present, setPresent] = useState<Record<string, boolean>>({});
  return (
    <AttendanceList
      people={people}
      present={present}
      onToggle={(key, checked) => setPresent((current) => ({ ...current, [key]: checked }))}
      onMarkAll={() => setPresent(Object.fromEntries(people.map((person) => [person.key, true])))}
      onAddWalkIn={(nome) => {
        setPeople((current) => [
          ...current,
          { key: `n:${nome}`, nome, semInscricao: true, removable: true },
        ]);
        setPresent((current) => ({ ...current, [`n:${nome}`]: true }));
      }}
      onRemove={(key) => setPeople((current) => current.filter((person) => person.key !== key))}
    />
  );
}

describe('lista da chamada', () => {
  afterEach(cleanup);

  it('marca, conta na hora e marca todos', () => {
    render(
      <Harness
        initial={[
          { key: 'a', nome: 'Ana Souza' },
          { key: 'b', nome: 'Bruno Lima' },
        ]}
      />,
    );

    expect(screen.getByText('0 de 2 presentes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Ana Souza' }));
    expect(screen.getByText('1 de 2 presentes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Marcar todos' }));
    expect(screen.getByText('2 de 2 presentes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Marcar todos' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('inclui quem veio sem inscricao, recusa nome curto ou repetido e tira antes de enviar', () => {
    render(<Harness initial={[{ key: 'a', nome: 'Ana Souza' }]} />);
    const field = screen.getByLabelText('Quem veio sem inscrição');

    fireEvent.change(field, { target: { value: ' a ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Incluir' }));
    expect(field).toHaveAccessibleDescription('Escreva o nome de quem veio.');

    fireEvent.change(field, { target: { value: 'ana souza' } });
    fireEvent.click(screen.getByRole('button', { name: 'Incluir' }));
    expect(field).toHaveAccessibleDescription('Esta pessoa já está na lista.');

    fireEvent.change(field, { target: { value: '  Carla   Dias ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Incluir' }));
    expect(screen.getByRole('checkbox', { name: /Carla Dias/ })).toBeChecked();
    expect(screen.getByText('sem inscrição')).toBeInTheDocument();
    expect(screen.getByText('1 de 2 presentes')).toBeInTheDocument();
    expect(field).toHaveValue('');

    fireEvent.click(screen.getByRole('button', { name: 'Tirar Carla Dias da chamada' }));
    expect(screen.queryByText('Carla Dias')).not.toBeInTheDocument();
  });
});
