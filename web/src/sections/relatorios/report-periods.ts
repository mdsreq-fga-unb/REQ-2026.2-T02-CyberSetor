import { monthLabel, shiftMonth } from '@/components/month-agenda';

export interface PeriodChoice {
  key: string;
  label: string;
  from: string;
  to: string;
}

// O campo de data emite anos parciais (0002, 0020...) enquanto a pessoa digita.
const COMPLETE_DATE = /^(19|20)\d{2}-\d{2}-\d{2}$/;

export function validPeriod(from: string, to: string): boolean {
  return COMPLETE_DATE.test(from) && COMPLETE_DATE.test(to) && from <= to;
}

function lastDay(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return `${month}-${String(new Date(Date.UTC(year, number, 0)).getUTCDate()).padStart(2, '0')}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Períodos prontos do relatório: o projeto inteiro, o mês anterior e o mês corrente até hoje. Um
 * mês fora da vigência do projeto não aparece; o mês que só toca a vigência fica nas datas dela, e
 * nenhum período passa de hoje.
 */
export function periodChoices(
  projectStart: string,
  projectEnd: string,
  today: string,
): PeriodChoice[] {
  const choices: PeriodChoice[] = [];
  const overlaps = (from: string, to: string) => from <= projectEnd && to >= projectStart;
  const clip = (from: string, to: string) => ({
    from: from < projectStart ? projectStart : from,
    to: to > projectEnd ? projectEnd : to,
  });

  if (projectStart <= today) {
    const ongoing = projectEnd > today;
    choices.push({
      key: 'projeto',
      label: ongoing ? 'Projeto inteiro, até hoje' : 'Projeto inteiro',
      from: projectStart,
      to: ongoing ? today : projectEnd,
    });
  }

  const current = today.slice(0, 7);
  const previous = shiftMonth(current, -1);
  if (overlaps(`${previous}-01`, lastDay(previous))) {
    choices.push({
      key: previous,
      label: capitalize(monthLabel(previous)),
      ...clip(`${previous}-01`, lastDay(previous)),
    });
  }
  if (overlaps(`${current}-01`, today)) {
    const period = clip(`${current}-01`, today);
    choices.push({
      key: current,
      label: `${capitalize(monthLabel(current))}${period.to === today ? ', até hoje' : ''}`,
      ...period,
    });
  }
  return choices;
}
