import { describe, expect, it } from 'vitest';
import { markTiming, planMarks, type IncomingMark, type StoredMark } from './attendance-rules.js';

const NOW = new Date('2026-11-30T15:00:00.000Z');

describe('momento da marcação', () => {
  it('no dia da atividade em Brasília vale como chamada, inclusive à noite', () => {
    expect(markTiming('2026-11-29', new Date('2026-11-30T02:30:00.000Z'), NOW)).toBe('ON_TIME');
  });

  it('em dia posterior é extemporânea', () => {
    expect(markTiming('2026-11-29', new Date('2026-11-30T03:00:00.000Z'), NOW)).toBe('LATE');
  });

  it('antes do dia ou à frente do relógio é recusada, com folga de cinco minutos', () => {
    expect(markTiming('2026-11-30', new Date('2026-11-30T02:59:00.000Z'), NOW)).toBe(
      'BEFORE_ACTIVITY',
    );
    expect(markTiming('2026-11-30', new Date('2026-11-30T15:04:00.000Z'), NOW)).toBe('ON_TIME');
    expect(markTiming('2026-11-30', new Date('2026-11-30T15:06:00.000Z'), NOW)).toBe('IN_FUTURE');
  });
});

const at = (hhmm: string) => new Date(`2026-11-30T${hhmm}:00.000Z`);
const mark = (
  id: string,
  marcadoEm: string,
  pessoa: { inscricaoId?: string; nomeAvulso?: string },
): IncomingMark => ({
  id,
  inscricaoId: pessoa.inscricaoId ?? null,
  nomeAvulso: pessoa.nomeAvulso ?? null,
  marcadoEm: at(marcadoEm),
});

describe('plano do lote de chamada', () => {
  it('o mesmo lote reenviado não cria nem muda nada', () => {
    const lote = [
      mark('a', '14:00', { inscricaoId: 'ana' }),
      mark('b', '14:01', { nomeAvulso: 'Rui' }),
    ];
    const stored: StoredMark[] = lote.map((item) => ({ ...item }));
    expect(planMarks(stored, lote).map((plan) => plan.kind)).toEqual(['ignore', 'ignore']);
  });

  it('duas chamadas da mesma inscrição viram um registro, e vale a marcação mais recente', () => {
    const stored: StoredMark[] = [{ ...mark('a', '14:00', { inscricaoId: 'ana' }) }];
    const plans = planMarks(stored, [
      mark('c', '14:30', { inscricaoId: 'ana' }),
      mark('d', '13:00', { inscricaoId: 'ana' }),
    ]);
    expect(plans.map((plan) => [plan.kind, plan.mark.id])).toEqual([
      ['ignore', 'd'],
      ['update', 'c'],
    ]);
    expect(plans[1]).toMatchObject({ kind: 'update', id: 'a' });
  });

  it('no mesmo lote, a mesma inscrição repetida cria uma vez e atualiza depois', () => {
    const plans = planMarks(
      [],
      [mark('x', '14:10', { inscricaoId: 'ana' }), mark('y', '14:00', { inscricaoId: 'ana' })],
    );
    expect(plans.map((plan) => plan.kind)).toEqual(['create', 'update']);
    expect(plans[1]).toMatchObject({ id: 'y' });
  });

  it('quem veio sem inscrição conta por marcação, e o id usado para outra pessoa é conflito', () => {
    const plans = planMarks(
      [{ ...mark('a', '14:00', { inscricaoId: 'ana' }) }],
      [
        mark('b', '14:00', { nomeAvulso: 'Rui' }),
        mark('c', '14:00', { nomeAvulso: 'Rui' }),
        mark('a', '14:05', { inscricaoId: 'bia' }),
      ],
    );
    expect(plans.map((plan) => [plan.kind, plan.mark.id])).toEqual([
      ['create', 'b'],
      ['create', 'c'],
      ['conflict', 'a'],
    ]);
  });
});
