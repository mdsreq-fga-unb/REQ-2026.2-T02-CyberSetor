import { describe, expect, it } from 'vitest';
import { contactAllowed, summarizeHistory, type AttendedActivity } from './participant-history.js';

const cultura = { id: 'p1', codigo: 'P01', titulo: 'Cultura Viva', instrumentoId: 'n1' };
const danca = { id: 'p2', codigo: 'P02', titulo: 'Dança na Rua', instrumentoId: 'n1' };
const oficina = { id: 'm1', nome: 'Oficina' };
const roda = { id: 'm2', nome: 'Apresentação' };

function activity(
  id: string,
  data: string,
  cargaHorariaMinutos: number | null,
  projeto = cultura,
  modalidade = oficina,
): AttendedActivity {
  return { id, titulo: `Atividade ${id}`, data, cargaHorariaMinutos, projeto, modalidade };
}

describe('histórico da pessoa', () => {
  it('soma a carga horária por projeto e por modalidade, com o período de cada projeto', () => {
    const summary = summarizeHistory([
      activity('a1', '2026-10-01', 120),
      activity('a2', '2026-11-05', 90, cultura, roda),
      activity('a3', '2026-09-10', 150, danca),
    ]);

    expect(summary.cargaHorariaMinutos).toBe(360);
    expect(summary.atividades.map((item) => item.id)).toEqual(['a2', 'a1', 'a3']);
    expect(summary.projetos).toEqual([
      {
        id: 'p1',
        codigo: 'P01',
        titulo: 'Cultura Viva',
        instrumentoId: 'n1',
        primeiraData: '2026-10-01',
        ultimaData: '2026-11-05',
        atividades: 2,
        cargaHorariaMinutos: 210,
      },
      {
        id: 'p2',
        codigo: 'P02',
        titulo: 'Dança na Rua',
        instrumentoId: 'n1',
        primeiraData: '2026-09-10',
        ultimaData: '2026-09-10',
        atividades: 1,
        cargaHorariaMinutos: 150,
      },
    ]);
    expect(summary.modalidades).toEqual([
      { id: 'm2', nome: 'Apresentação', atividades: 1, cargaHorariaMinutos: 90 },
      { id: 'm1', nome: 'Oficina', atividades: 2, cargaHorariaMinutos: 270 },
    ]);
  });

  it('conta uma vez a atividade com duas presenças da mesma pessoa', () => {
    const summary = summarizeHistory([
      activity('a1', '2026-10-01', 120),
      activity('a1', '2026-10-01', 120),
    ]);

    expect(summary.atividades).toHaveLength(1);
    expect(summary.cargaHorariaMinutos).toBe(120);
    expect(summary.projetos[0]).toMatchObject({ atividades: 1, cargaHorariaMinutos: 120 });
  });

  it('mantém no histórico a atividade sem carga horária, sem somar horas', () => {
    const summary = summarizeHistory([
      activity('a1', '2026-10-01', null),
      activity('a2', '2026-10-02', 60),
    ]);

    expect(summary.atividades.map((item) => item.id)).toEqual(['a2', 'a1']);
    expect(summary.cargaHorariaMinutos).toBe(60);
    expect(summary.modalidades).toEqual([
      { id: 'm1', nome: 'Oficina', atividades: 2, cargaHorariaMinutos: 60 },
    ]);
  });

  it('sem presença, histórico vazio e zero horas', () => {
    expect(summarizeHistory([])).toEqual({
      cargaHorariaMinutos: 0,
      atividades: [],
      projetos: [],
      modalidades: [],
    });
  });
});

describe('autorização de contato para convite', () => {
  const at = (iso: string) => new Date(iso);

  it('vale com a autorização dada e não revogada', () => {
    expect(
      contactAllowed([
        {
          autorizaComunicados: true,
          inscritoEm: at('2026-10-01T13:00:00Z'),
          comunicadosRevogadosEm: null,
        },
      ]),
    ).toBe(true);
  });

  it('não vale sem autorização ou com a autorização revogada', () => {
    expect(contactAllowed([])).toBe(false);
    expect(
      contactAllowed([
        {
          autorizaComunicados: false,
          inscritoEm: at('2026-10-01T13:00:00Z'),
          comunicadosRevogadosEm: null,
        },
      ]),
    ).toBe(false);
    expect(
      contactAllowed([
        {
          autorizaComunicados: true,
          inscritoEm: at('2026-10-01T13:00:00Z'),
          comunicadosRevogadosEm: at('2026-10-20'),
        },
      ]),
    ).toBe(false);
  });

  it('revogação pedida depois de outra autorização vale para todas', () => {
    expect(
      contactAllowed([
        {
          autorizaComunicados: true,
          inscritoEm: at('2026-11-01T13:00:00Z'),
          comunicadosRevogadosEm: null,
        },
        {
          autorizaComunicados: true,
          inscritoEm: at('2026-09-01T13:00:00Z'),
          comunicadosRevogadosEm: at('2026-11-01'),
        },
      ]),
    ).toBe(false);
  });

  it('autorização dada depois da revogação volta a valer', () => {
    expect(
      contactAllowed([
        {
          autorizaComunicados: true,
          inscritoEm: at('2026-11-10T13:00:00Z'),
          comunicadosRevogadosEm: null,
        },
        {
          autorizaComunicados: true,
          inscritoEm: at('2026-09-01T13:00:00Z'),
          comunicadosRevogadosEm: at('2026-10-01'),
        },
      ]),
    ).toBe(true);
  });

  it('compara a revogação com o dia da autorização em Brasília', () => {
    expect(
      contactAllowed([
        {
          autorizaComunicados: true,
          inscritoEm: at('2026-11-02T01:00:00Z'),
          comunicadosRevogadosEm: null,
        },
        {
          autorizaComunicados: true,
          inscritoEm: at('2026-09-01T13:00:00Z'),
          comunicadosRevogadosEm: at('2026-11-01'),
        },
      ]),
    ).toBe(false);
  });
});
