import { todayInBrasilia } from '../goals/goal-deadline.js';

export interface AttendedActivity {
  id: string;
  titulo: string;
  data: string;
  cargaHorariaMinutos: number | null;
  projeto: { id: string; codigo: string; titulo: string; instrumentoId: string };
  modalidade: { id: string; nome: string };
}

export interface ProjectHistory {
  id: string;
  codigo: string;
  titulo: string;
  instrumentoId: string;
  primeiraData: string;
  ultimaData: string;
  atividades: number;
  cargaHorariaMinutos: number;
}

export interface ModalityHistory {
  id: string;
  nome: string;
  atividades: number;
  cargaHorariaMinutos: number;
}

export interface HistorySummary {
  cargaHorariaMinutos: number;
  atividades: AttendedActivity[];
  projetos: ProjectHistory[];
  modalidades: ModalityHistory[];
}

/** Atividade sem carga horária (cadastrada antes do horário) entra no histórico com zero hora. */
export function summarizeHistory(attended: readonly AttendedActivity[]): HistorySummary {
  const atividades = [...new Map(attended.map((item) => [item.id, item])).values()].sort(
    (a, b) => b.data.localeCompare(a.data) || a.titulo.localeCompare(b.titulo, 'pt-BR'),
  );
  const projetos = new Map<string, ProjectHistory>();
  const modalidades = new Map<string, ModalityHistory>();
  let total = 0;
  for (const activity of atividades) {
    const minutos = activity.cargaHorariaMinutos ?? 0;
    total += minutos;
    const projeto = projetos.get(activity.projeto.id) ?? {
      ...activity.projeto,
      primeiraData: activity.data,
      ultimaData: activity.data,
      atividades: 0,
      cargaHorariaMinutos: 0,
    };
    projeto.atividades += 1;
    projeto.cargaHorariaMinutos += minutos;
    if (activity.data < projeto.primeiraData) projeto.primeiraData = activity.data;
    if (activity.data > projeto.ultimaData) projeto.ultimaData = activity.data;
    projetos.set(projeto.id, projeto);

    const modalidade = modalidades.get(activity.modalidade.id) ?? {
      ...activity.modalidade,
      atividades: 0,
      cargaHorariaMinutos: 0,
    };
    modalidade.atividades += 1;
    modalidade.cargaHorariaMinutos += minutos;
    modalidades.set(modalidade.id, modalidade);
  }
  return {
    cargaHorariaMinutos: total,
    atividades,
    projetos: [...projetos.values()],
    modalidades: [...modalidades.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  };
}

export interface ContactConsent {
  autorizaComunicados: boolean;
  inscritoEm: Date;
  comunicadosRevogadosEm: Date | null;
}

/**
 * A revogação vale por inscrição, mas o pedido do titular diz respeito à pessoa: uma revogação
 * pedida no dia da autorização mais recente ou depois dela também barra o convite.
 */
export function contactAllowed(consents: readonly ContactConsent[]): boolean {
  const given = consents
    .filter((consent) => consent.autorizaComunicados && !consent.comunicadosRevogadosEm)
    .map((consent) => todayInBrasilia(consent.inscritoEm))
    .sort();
  const latest = given.at(-1);
  if (!latest) return false;
  return !consents.some(
    (consent) =>
      consent.comunicadosRevogadosEm &&
      consent.comunicadosRevogadosEm.toISOString().slice(0, 10) >= latest,
  );
}
