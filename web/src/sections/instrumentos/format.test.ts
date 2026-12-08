import type { Instrument } from '@/types/instrumentos';
import {
  documentFileProblem,
  formatBytes,
  inCapture,
  instrumentName,
  situationDetail,
  situationVariant,
} from './format';

const BASE = {
  tipo: 'TERMO_FOMENTO',
  nome: null,
  orgaoConcedente: 'Secretaria de Cultura',
  situacao: 'TRAVADO',
  situacaoDesde: '2026-11-10T15:00:00.000Z',
  situacaoPrevisao: null,
} as unknown as Instrument;

describe('projeto', () => {
  it('nome, titulo da primeira parte ou tipo e orgao', () => {
    expect(instrumentName({ ...BASE, nome: 'Escola Carnavalesca' })).toBe('Escola Carnavalesca');
    expect(instrumentName(BASE, 'Oficinas de dança')).toBe('Oficinas de dança');
    expect(instrumentName(BASE)).toBe('Termo de fomento · Secretaria de Cultura');
  });

  it('situacao travada em atencao, com desde e previsao', () => {
    expect(situationVariant('TRAVADO')).toBe('warning');
    expect(situationVariant('AGUARDANDO_RECURSO')).toBe('secondary');
    expect(situationVariant('EM_EXECUCAO')).toBe('secondary');
    expect(situationVariant('APLICADO')).toBe('outline');
    expect(situationVariant('CONTA_ABERTA')).toBe('secondary');
    expect(situationDetail(BASE)).toBe('desde 10/11');
    expect(situationDetail({ ...BASE, situacaoPrevisao: '2026-12-15' })).toBe(
      'desde 10/11 · previsão 15/12/2026',
    );
  });

  it('em captacao vai de aplicado a aguardando recurso', () => {
    expect(
      (['APLICADO', 'APROVADO', 'CONTA_ABERTA', 'AGUARDANDO_RECURSO'] as const).every((situacao) =>
        inCapture({ situacao }),
      ),
    ).toBe(true);
    expect(inCapture({ situacao: 'EM_EXECUCAO' })).toBe(false);
    expect(inCapture({ situacao: 'TRAVADO' })).toBe(false);
  });

  it('situacao sem data de inicio nao quebra', () => {
    const semData = { ...BASE, situacaoDesde: undefined } as unknown as typeof BASE;
    expect(situationDetail(semData)).toBe('');
    expect(situationDetail({ ...semData, situacaoPrevisao: '2026-12-15' })).toBe(
      'previsão 15/12/2026',
    );
  });
});

describe('documento formal', () => {
  it('tamanho em KB ou MB, com virgula', () => {
    expect(formatBytes(300)).toBe('1 KB');
    expect(formatBytes(250 * 1024)).toBe('250 KB');
    expect(formatBytes(1_572_864)).toBe('1,5 MB');
  });

  it('confere extensao e tamanho antes do envio', () => {
    const file = (name: string, size: number) => {
      const value = new File(['x'], name);
      Object.defineProperty(value, 'size', { value: size });
      return value;
    };
    expect(documentFileProblem(file('termo.PDF', 10))).toBeNull();
    expect(documentFileProblem(file('termo.docx', 10))).toBeNull();
    expect(documentFileProblem(file('termo.doc', 10))).toMatch(/PDF ou DOCX/);
    expect(documentFileProblem(file('termo.pdf', 20 * 1024 * 1024 + 1))).toMatch(/20 MB/);
    expect(documentFileProblem(file('termo.pdf', 0))).toMatch(/vazio/);
  });
});
