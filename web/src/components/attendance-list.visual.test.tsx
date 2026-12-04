import { useState } from 'react';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { AttendanceList, type AttendancePerson } from './attendance-list';

const PEOPLE: AttendancePerson[] = [
  { key: 'k', nome: 'Kauã Ribeiro' },
  { key: 'm', nome: 'Marina Costa' },
];

function Attendance() {
  const [present, setPresent] = useState<Record<string, boolean>>({});
  return (
    <AttendanceList
      people={PEOPLE}
      present={present}
      onToggle={(key, checked) => setPresent((current) => ({ ...current, [key]: checked }))}
      onMarkAll={() => setPresent({ k: true, m: true })}
      onAddWalkIn={() => {}}
    />
  );
}

describe.each([
  ['celular', 360],
  ['desktop', 1280],
])('chamada no %s', (device, width) => {
  it('depois de marcar todos pelo teclado, o foco fica no botao', async () => {
    await page.viewport(width, 800);
    const screen = await render(<Attendance />);
    const markAll = screen.getByRole('button', { name: 'Marcar todos' });

    markAll.element().focus();
    await userEvent.keyboard('{Enter}');

    await expect.element(screen.getByText('2 de 2 presentes')).toBeVisible();
    expect(document.activeElement).toBe(markAll.element());
    await expect.element(markAll).toHaveAttribute('aria-disabled', 'true');
  });
});
