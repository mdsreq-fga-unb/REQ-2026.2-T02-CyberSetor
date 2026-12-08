export interface OverviewActivity {
  id: string;
  titulo: string;
  data: string;
}

export interface OverviewGoal {
  id: string;
  ordem: number;
  numero: string;
  objetivo: string;
  concluida: boolean;
  rascunho: boolean;
  atividades: OverviewActivity[];
  comprovacoes: string[];
}

export interface MissingEvidence {
  metaId: string;
  metaOrdem: number;
  numero: string;
  metaObjetivo: string;
  atividadeId: string;
  atividadeTitulo: string;
  atividadeData: string;
}

function latestPast(atividades: OverviewActivity[], today: string): OverviewActivity | null {
  return atividades
    .filter((atividade) => atividade.data < today)
    .reduce<OverviewActivity | null>(
      (latest, atividade) =>
        !latest ||
        atividade.data > latest.data ||
        (atividade.data === latest.data && atividade.titulo < latest.titulo)
          ? atividade
          : latest,
      null,
    );
}

/** Falta comprovação quando nenhum arquivo ativo da meta é do dia da última atividade realizada ou posterior. */
export function missingEvidence(goals: OverviewGoal[], today: string): MissingEvidence[] {
  return goals.flatMap((goal) => {
    if (goal.concluida || goal.rascunho) return [];
    const atividade = latestPast(goal.atividades, today);
    if (!atividade) return [];
    if (goal.comprovacoes.some((dataReferencia) => dataReferencia >= atividade.data)) return [];
    return [
      {
        metaId: goal.id,
        metaOrdem: goal.ordem,
        numero: goal.numero,
        metaObjetivo: goal.objetivo,
        atividadeId: atividade.id,
        atividadeTitulo: atividade.titulo,
        atividadeData: atividade.data,
      },
    ];
  });
}
