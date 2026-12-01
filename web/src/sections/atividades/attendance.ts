import type { Attendance, AttendanceMark } from '@/types/chamada';
import type { RegisteredPerson } from '@/types/inscricoes';

export interface WalkIn {
  /** Id da marcação, gerado no aparelho ao incluir a pessoa. */
  id: string;
  nome: string;
}

export interface AttendanceRow {
  key: string;
  nome: string;
  inscricaoId?: string;
  nomeAvulso?: string;
  /** Id da marcação já guardada, ou o gerado para quem foi incluído agora. */
  recordId?: string;
  /** Presença já guardada; ausente quando a pessoa ainda não está na chamada. */
  saved?: boolean;
  semInscricao: boolean;
  removable: boolean;
}

const byName = (a: AttendanceRow, b: AttendanceRow) => a.nome.localeCompare(b.nome, 'pt-BR');

/**
 * Linhas da chamada: os inscritos confirmados, quem já está na chamada guardada e quem foi incluído
 * agora sem inscrição, nesta ordem.
 */
export function attendanceRows(
  confirmed: readonly RegisteredPerson[],
  attendance: Attendance | undefined,
  walkIns: readonly WalkIn[],
): AttendanceRow[] {
  const records = attendance?.registros ?? [];
  const recordOf = new Map(
    records.flatMap((record) => (record.inscricaoId ? [[record.inscricaoId, record]] : [])),
  );
  const registered: AttendanceRow[] = confirmed.map((person) => {
    const record = recordOf.get(person.id);
    return {
      key: `i:${person.id}`,
      nome: person.nome,
      inscricaoId: person.id,
      recordId: record?.id,
      saved: record?.presente,
      semInscricao: false,
      removable: false,
    };
  });
  const listed = new Set(confirmed.map((person) => person.id));
  const fromRecords: AttendanceRow[] = records
    .filter((record) => (record.inscricaoId ? !listed.has(record.inscricaoId) : true))
    .map((record) => ({
      key: record.inscricaoId ? `i:${record.inscricaoId}` : `r:${record.id}`,
      nome: record.nome ?? 'Nome oculto',
      ...(record.inscricaoId
        ? { inscricaoId: record.inscricaoId }
        : { nomeAvulso: record.nome ?? '' }),
      recordId: record.id,
      saved: record.presente,
      semInscricao: record.semInscricao,
      removable: false,
    }));
  const added: AttendanceRow[] = walkIns.map((walkIn) => ({
    key: `n:${walkIn.id}`,
    nome: walkIn.nome,
    nomeAvulso: walkIn.nome,
    recordId: walkIn.id,
    semInscricao: true,
    removable: true,
  }));
  return [
    ...[...registered, ...fromRecords.filter((row) => !row.semInscricao)].sort(byName),
    ...fromRecords.filter((row) => row.semInscricao).sort(byName),
    ...added,
  ];
}

export function initialPresence(rows: readonly AttendanceRow[]): Record<string, boolean> {
  return Object.fromEntries(rows.map((row) => [row.key, row.saved ?? row.removable]));
}

/**
 * O lote a enviar: só o que mudou em relação à chamada guardada. Inscrito ainda fora da chamada
 * entra mesmo desmarcado, como ausente; quem veio sem inscrição e foi desmarcado antes de enviar
 * não entra.
 */
export function marksToSend(
  rows: readonly AttendanceRow[],
  present: Record<string, boolean>,
  marcadoEm: string,
  newId: () => string,
): AttendanceMark[] {
  return rows.flatMap((row): AttendanceMark[] => {
    const presente = Boolean(present[row.key]);
    if (row.saved === presente) return [];
    if (row.removable && !presente) return [];
    const person = row.inscricaoId
      ? { inscricaoId: row.inscricaoId }
      : { nomeAvulso: row.nomeAvulso ?? row.nome };
    return [{ id: row.recordId ?? newId(), ...person, presente, marcadoEm }];
  });
}
