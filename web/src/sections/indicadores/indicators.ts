import type { BarItem } from '@/components/bar-list';
import { formatDate } from '@/lib/br';
import type { IndicadorCodigo, ProjectIndicators } from '@/types/indicadores';

export const INDICATOR_LABEL: Record<IndicadorCodigo, string> = {
  PARTICIPACAO_POR_MODALIDADE: 'Participação por modalidade',
  PARTICIPACAO_POR_ATIVIDADE: 'Presença por atividade',
  METAS_POR_SITUACAO: 'Etapas por situação',
  COMPROVACOES_POR_META: 'Comprovações por meta',
  INSCRICOES_ABERTAS: 'Inscrições abertas',
};

export const INDICATOR_NOTE: Partial<Record<IndicadorCodigo, string>> = {
  PARTICIPACAO_POR_MODALIDADE:
    'Pessoas distintas pela chamada; atividade realizada sem chamada conta as inscrições confirmadas.',
  METAS_POR_SITUACAO: 'Conta as etapas e as metas sem etapas; o rascunho conta à parte.',
};

const plural = (count: number, one: string, many: string) =>
  `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;

/** As linhas de cada indicador, com o valor por extenso. */
export function indicatorBars(code: IndicadorCodigo, data: ProjectIndicators): BarItem[] {
  switch (code) {
    case 'PARTICIPACAO_POR_MODALIDADE':
      return data.participacaoPorModalidade.map((row) => ({
        id: row.modalidadeId,
        label: row.nome,
        value: row.pessoas,
        text: `${plural(row.pessoas, 'pessoa', 'pessoas')} · ${plural(row.atividades, 'atividade', 'atividades')}`,
      }));
    case 'PARTICIPACAO_POR_ATIVIDADE':
      // Quem veio sem inscrição conta entre os presentes e entre os esperados.
      return data.participacaoPorAtividade.map((row) => ({
        id: row.atividadeId,
        label: `${formatDate(row.data).slice(0, 5)} ${row.titulo}`,
        value: row.chamadaFeita ? row.presentes : 0,
        max: row.confirmadas + row.avulsos,
        text: row.chamadaFeita
          ? `${row.presentes} de ${row.confirmadas + row.avulsos} presentes`
          : `Sem chamada · ${plural(row.confirmadas, 'confirmada', 'confirmadas')}`,
      }));
    case 'METAS_POR_SITUACAO': {
      const situacoes = data.metasPorSituacao;
      return [
        { id: 'CONCLUIDA', label: 'Concluída', value: situacoes.CONCLUIDA, tone: 'success' },
        { id: 'EM_ANDAMENTO', label: 'Em andamento', value: situacoes.EM_ANDAMENTO },
        { id: 'PENDENTE', label: 'Pendente', value: situacoes.PENDENTE, tone: 'chart-3' },
        { id: 'rascunho', label: 'Rascunho', value: situacoes.rascunho, tone: 'chart-5' },
      ].map((row) => ({ ...row, text: String(row.value) }) as BarItem);
    }
    case 'COMPROVACOES_POR_META':
      return data.comprovacoesPorMeta.map((row) => ({
        id: row.metaId,
        label: `${row.numero}. ${row.objetivo}`,
        value: row.comprovacoes,
        text: plural(row.comprovacoes, 'comprovação', 'comprovações'),
        tone: 'chart-2',
      }));
    case 'INSCRICOES_ABERTAS':
      return [];
  }
}
