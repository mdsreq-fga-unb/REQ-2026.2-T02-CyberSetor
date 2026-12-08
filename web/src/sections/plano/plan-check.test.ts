import type { ProjectFile } from '@/types/arquivos';
import type { Instrument } from '@/types/instrumentos';
import type { Goal } from '@/types/metas';
import { planParts } from './plan-check';

const INSTRUMENT = { numeroInstrumento: '961234/2026' } as Instrument;

function goal(id: string, overrides: Partial<Goal> = {}): Goal {
  return {
    id,
    ordem: 1,
    metaPaiId: null,
    objetivo: id,
    indicador: 'Jovens formados',
    periodoInicio: '2026-01-01',
    periodoFim: '2026-06-30',
    setor: { id: 's', nome: 'Pedagógico', ativo: true },
    formaComprovacao: 'Lista de presença; Fotos',
    resultado: null,
    ...overrides,
  } as Goal;
}

const META = goal('m1', { indicador: null, setor: null, formaComprovacao: null });
const ETAPA_1 = goal('e1', { metaPaiId: 'm1', ordem: 1 });
const ETAPA_2 = goal('e2', { metaPaiId: 'm1', ordem: 2, setor: null, periodoFim: null });
const SOLTA = goal('m2', { ordem: 2, formaComprovacao: null });

function byId(parts: ReturnType<typeof planParts>) {
  return Object.fromEntries(parts.map((part) => [part.id, part]));
}

describe('conferencia do plano de trabalho', () => {
  it('confere as folhas: a meta com etapas nao conta, as etapas e a meta solta sim', () => {
    const parts = byId(
      planParts({ instrument: INSTRUMENT, goals: [META, ETAPA_1, ETAPA_2, SOLTA], files: [] }),
    );
    expect(parts.IDENTIFICACAO).toMatchObject({ done: true });
    expect(parts.METAS).toMatchObject({
      done: true,
      note: '2 metas e 2 etapas, todas com indicador',
    });
    expect(parts.CRONOGRAMA).toMatchObject({
      done: false,
      note: '1 etapa sem início ou término',
      firstMissing: ETAPA_2,
    });
    expect(parts.EQUIPES).toMatchObject({ done: false, note: '1 etapa sem equipe' });
    expect(parts.MEIOS).toMatchObject({
      done: false,
      note: '1 meta sem meio de aferição',
      firstMissing: SOLTA,
    });
    expect(parts.PLANO_ASSINADO).toMatchObject({
      done: false,
      note: 'falta anexar o PDF do plano',
    });
  });

  it('sem metas, as partes esperam as metas; sem numero, a identificacao fica pendente', () => {
    const parts = byId(planParts({ instrument: {} as Instrument, goals: [], files: undefined }));
    expect(parts.IDENTIFICACAO).toMatchObject({
      done: false,
      note: 'falta o número do instrumento no cadastro',
    });
    expect(parts.METAS).toMatchObject({ done: false, note: 'nenhuma meta ainda' });
    expect(parts.CRONOGRAMA).toMatchObject({ done: false, note: 'entra com as metas e etapas' });
    expect(parts.PLANO_ASSINADO).toBeUndefined();
  });

  it('o plano assinado e o PDF em documentos de gestao', () => {
    const pdf = { pasta: 'DOCUMENTOS_GESTAO', tipoConteudo: 'application/pdf' } as ProjectFile;
    const elsewhere = { ...pdf, pasta: 'EXECUCAO_TECNICA' } as ProjectFile;
    expect(
      byId(planParts({ instrument: INSTRUMENT, goals: [], files: [elsewhere] })).PLANO_ASSINADO
        .done,
    ).toBe(false);
    expect(
      byId(planParts({ instrument: INSTRUMENT, goals: [], files: [pdf] })).PLANO_ASSINADO.done,
    ).toBe(true);
  });
});
