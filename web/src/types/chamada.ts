/** Marcação enviada do aparelho; o `id` é gerado no cliente e torna o envio idempotente. */
export interface AttendanceMark {
  id: string;
  inscricaoId?: string;
  nomeAvulso?: string;
  presente: boolean;
  marcadoEm: string;
}

export interface SaveAttendanceInput {
  registros: AttendanceMark[];
  /** Obrigatória quando a chamada é lançada depois do dia da atividade. */
  justificativa?: string;
}

export interface AttendanceRecord {
  id: string;
  inscricaoId: string | null;
  nome: string | null;
  semInscricao: boolean;
  presente: boolean;
  marcadoEm: string;
  registradoPor: { id: string; nome: string };
  extemporanea: boolean;
  justificativa: string | null;
}

export interface Attendance {
  atividadeId: string;
  data: string;
  presentes: number;
  ausentes: number;
  /** Pela tabela "O que cada perfil vê"; sem nomes, `registros` vem vazio. */
  nomesVisiveis: boolean;
  registros: AttendanceRecord[];
}
