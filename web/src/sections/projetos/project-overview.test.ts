import type { Activity } from '@/types/atividades';
import type { Goal } from '@/types/metas';
import { teamSummaries, upcomingActivities } from './project-overview';

function goal(setor: { id: string; nome: string } | null, alertaPrazo: Goal['alertaPrazo']): Goal {
  return { setor, alertaPrazo } as Goal;
}

function activity(id: string, data: string, horaInicio: string | null = null): Activity {
  return { id, data, horaInicio } as Activity;
}

describe('visao geral do projeto', () => {
  it('conta metas e atrasadas por equipe, com sem equipe por ultimo', () => {
    const musica = { id: 'b', nome: 'Música' };
    const danca = { id: 'a', nome: 'Dança' };
    expect(
      teamSummaries([
        goal(null, null),
        goal(musica, 'VENCIDA'),
        goal(danca, 'VENCENDO'),
        goal(musica, null),
      ]),
    ).toEqual([
      { id: 'a', nome: 'Dança', total: 1, atrasadas: 0 },
      { id: 'b', nome: 'Música', total: 2, atrasadas: 1 },
      { id: '', nome: 'Sem equipe', total: 1, atrasadas: 0 },
    ]);
  });

  it('proximas atividades a partir de hoje, em ordem e no maximo cinco', () => {
    const list = [
      activity('passada', '2026-11-29'),
      activity('tarde', '2026-11-30', '15:00'),
      activity('manha', '2026-11-30', '09:00'),
      ...['01', '02', '03', '04'].map((day) => activity(day, `2026-12-${day}`)),
    ];
    expect(upcomingActivities(list, '2026-11-30').map((item) => item.id)).toEqual([
      'manha',
      'tarde',
      '01',
      '02',
      '03',
    ]);
  });
});
