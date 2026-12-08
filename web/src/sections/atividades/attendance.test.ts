import type { Attendance, AttendanceRecord } from '@/types/chamada';
import type { RegisteredPerson } from '@/types/inscricoes';
import { attendanceRows, initialPresence, marksToSend } from './attendance';

const person = (id: string, nome: string) => ({ id, nome }) as RegisteredPerson;

const record = (overrides: Partial<AttendanceRecord>): AttendanceRecord => ({
  id: 'r1',
  inscricaoId: null,
  nome: null,
  semInscricao: false,
  presente: true,
  marcadoEm: '2026-11-20T13:00:00.000Z',
  registradoPor: { id: 'u1', nome: 'Paula' },
  extemporanea: false,
  justificativa: null,
  ...overrides,
});

const attendance = (registros: AttendanceRecord[]): Attendance => ({
  atividadeId: 'a1',
  data: '2026-11-20',
  presentes: registros.filter((item) => item.presente).length,
  ausentes: registros.filter((item) => !item.presente).length,
  nomesVisiveis: true,
  registros,
});

describe('linhas e lote da chamada', () => {
  it('junta inscritos, quem ja esta na chamada e quem veio sem inscricao', () => {
    const rows = attendanceRows(
      [person('i2', 'Bruno'), person('i1', 'Ana')],
      attendance([
        record({ id: 'r1', inscricaoId: 'i1', nome: 'Ana', presente: true }),
        record({ id: 'r9', inscricaoId: 'i9', nome: 'Carla', presente: false }),
        record({ id: 'r5', nome: 'Diego', semInscricao: true }),
      ]),
      [{ id: 'novo', nome: 'Eva' }],
    );

    expect(rows.map((row) => [row.key, row.nome, row.saved])).toEqual([
      ['i:i1', 'Ana', true],
      ['i:i2', 'Bruno', undefined],
      ['i:i9', 'Carla', false],
      ['r:r5', 'Diego', true],
      ['n:novo', 'Eva', undefined],
    ]);
    expect(initialPresence(rows)).toEqual({
      'i:i1': true,
      'i:i2': false,
      'i:i9': false,
      'r:r5': true,
      'n:novo': true,
    });
  });

  it('envia so o que mudou, reaproveita o id guardado e gera id para o novo', () => {
    const rows = attendanceRows(
      [person('i1', 'Ana'), person('i2', 'Bruno')],
      attendance([record({ id: 'r1', inscricaoId: 'i1', nome: 'Ana', presente: true })]),
      [
        { id: 'w1', nome: 'Eva' },
        { id: 'w2', nome: 'Fábio' },
      ],
    );
    const present = { 'i:i1': true, 'i:i2': false, 'n:w1': true, 'n:w2': false };
    let next = 0;
    const marks = marksToSend(rows, present, '2026-11-20T14:00:00.000Z', () => `gerado-${++next}`);

    expect(marks).toEqual([
      {
        id: 'gerado-1',
        inscricaoId: 'i2',
        presente: false,
        marcadoEm: '2026-11-20T14:00:00.000Z',
      },
      { id: 'w1', nomeAvulso: 'Eva', presente: true, marcadoEm: '2026-11-20T14:00:00.000Z' },
    ]);
  });

  it('corrigir quem ja estava na chamada usa o mesmo id', () => {
    const rows = attendanceRows(
      [],
      attendance([record({ id: 'r5', nome: 'Diego', semInscricao: true, presente: true })]),
      [],
    );
    expect(marksToSend(rows, { 'r:r5': false }, 'agora', () => 'x')).toEqual([
      { id: 'r5', nomeAvulso: 'Diego', presente: false, marcadoEm: 'agora' },
    ]);
  });
});
