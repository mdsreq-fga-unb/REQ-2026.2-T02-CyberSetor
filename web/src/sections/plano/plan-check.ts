import type { Instrument } from '@/types/instrumentos';
import type { ProjectFile } from '@/types/arquivos';
import type { Goal } from '@/types/metas';
import { leaves } from '@/sections/metas/goal-tree';
import { measurementMeans } from '@/sections/metas/goal-signal';

export type PlanPartId =
  'IDENTIFICACAO' | 'METAS' | 'CRONOGRAMA' | 'EQUIPES' | 'MEIOS' | 'PLANO_ASSINADO';

export interface PlanPart {
  id: PlanPartId;
  title: string;
  done: boolean;
  note: string;
  /** Primeira folha a completar, quando a parte depende das metas e etapas. */
  firstMissing: Goal | null;
}

function count(total: number, one: string, many: string): string {
  return `${total} ${total === 1 ? one : many}`;
}

/** "1 etapa", "2 metas" ou "3 metas e etapas", conforme o que está pendente. */
function pendingCount(pending: Goal[]): string {
  const steps = pending.filter((goal) => goal.metaPaiId).length;
  if (steps === 0) return count(pending.length, 'meta', 'metas');
  if (steps === pending.length) return count(pending.length, 'etapa', 'etapas');
  return `${pending.length} metas e etapas`;
}

function leafPart(
  id: PlanPartId,
  title: string,
  all: Goal[],
  missing: (goal: Goal) => boolean,
  done: string,
  lacking: string,
): PlanPart {
  if (all.length === 0) {
    return { id, title, done: false, note: 'entra com as metas e etapas', firstMissing: null };
  }
  const pending = all.filter(missing);
  return {
    id,
    title,
    done: pending.length === 0,
    note: pending.length === 0 ? done : `${pendingCount(pending)} ${lacking}`,
    firstMissing: pending[0] ?? null,
  };
}

export function isSignedPlan(file: ProjectFile): boolean {
  return file.pasta === 'DOCUMENTOS_GESTAO' && file.tipoConteudo === 'application/pdf';
}

/**
 * Conferência do plano de trabalho, nas partes que o sistema calcula. Os campos valem para a folha:
 * a etapa, ou a meta sem etapas. `files` indefinido quando o perfil não lê os documentos de gestão.
 */
export function planParts({
  instrument,
  goals,
  files,
}: {
  instrument: Instrument | undefined;
  goals: Goal[];
  files: ProjectFile[] | undefined;
}): PlanPart[] {
  const all = leaves(goals);
  const metas = goals.filter((goal) => !goal.metaPaiId).length;
  const steps = goals.length - metas;
  const parts: PlanPart[] = [
    {
      id: 'IDENTIFICACAO',
      title: 'Identificação',
      done: Boolean(instrument?.numeroInstrumento),
      note: !instrument
        ? 'do cadastro do projeto'
        : instrument.numeroInstrumento
          ? 'do cadastro do projeto'
          : 'falta o número do instrumento no cadastro',
      firstMissing: null,
    },
    {
      ...leafPart(
        'METAS',
        'Metas e etapas',
        all,
        (goal) => !goal.indicador,
        `${count(metas, 'meta', 'metas')} e ${count(steps, 'etapa', 'etapas')}, todas com indicador`,
        'sem indicador',
      ),
      ...(all.length === 0 ? { note: 'nenhuma meta ainda' } : {}),
    },
    leafPart(
      'CRONOGRAMA',
      'Cronograma',
      all,
      (goal) => !goal.periodoInicio || !goal.periodoFim,
      'todas com início e término',
      'sem início ou término',
    ),
    leafPart('EQUIPES', 'Equipes', all, (goal) => !goal.setor, 'todas com equipe', 'sem equipe'),
    leafPart(
      'MEIOS',
      'Meios de aferição',
      all,
      (goal) => measurementMeans(goal.formaComprovacao).length === 0,
      'todas dizem o que as comprova',
      'sem meio de aferição',
    ),
  ];
  if (files) {
    const signed = files.some(isSignedPlan);
    parts.push({
      id: 'PLANO_ASSINADO',
      title: 'Plano assinado',
      done: signed,
      note: signed ? 'PDF em Documentos de gestão' : 'falta anexar o PDF do plano',
      firstMissing: null,
    });
  }
  return parts;
}
