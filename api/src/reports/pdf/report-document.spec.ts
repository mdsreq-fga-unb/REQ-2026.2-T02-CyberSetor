import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ReportGoalItemResponse } from '../reports.dto.js';
import { buildReportDocument, type ReportForPdf } from './report-document.js';
import { fontAccessAllowed, ReportPdfRenderer } from './report-pdf.renderer.js';

function goal(overrides: Partial<ReportGoalItemResponse> = {}): ReportGoalItemResponse {
  return {
    id: 'item-1',
    metaId: 'meta-1',
    resultadoMetaId: 'resultado-1',
    metaOrdem: 1,
    numero: '1',
    posicao: 1,
    metaOrigem: 'EDITAL',
    metaObjetivo: 'Formar jovens em oficinas artísticas',
    metaDescricao: 'Realizar oficinas com 100 participantes',
    metaIndicador: 'Participantes com frequência mínima de 75%',
    modalidadeAfericao: 'QUANTITATIVA',
    unidade: 'participantes',
    parametroPlanejado: 100,
    valorAlcancado: 80.5,
    percentual: 80.5,
    alcance: 'PARCIALMENTE_CUMPRIDA',
    resultadoDataReferencia: '2025-06-15',
    resultadoDescricao: '80 participantes com lista de presença.',
    justificativa: 'Calendário reduzido pela reforma do galpão.',
    ...overrides,
  };
}

const REPORT: ReportForPdf = {
  versao: 1,
  versaoAnterior: null,
  motivoRetificacao: null,
  periodoInicio: '2025-01-01',
  periodoFim: '2025-06-30',
  criadoEm: new Date('2025-07-02T17:30:00.000Z'),
  emitidoPorNome: 'Beatriz Gestão',
  projetoCodigo: 'P01',
  projetoTitulo: 'Oficinas Culturais no Setor',
  instrumentoTipo: 'PARCERIA',
  orgaoConcedente: 'Secretaria de Cultura do DF',
  numeroProcesso: '00150-00009999/2025-01',
  metas: [
    goal(),
    goal({
      id: 'item-2',
      metaId: 'meta-2',
      metaOrdem: 1,
      numero: '2.1',
      posicao: 2,
      metaOrigem: 'PROJETO',
      metaIndicador: null,
      modalidadeAfericao: 'QUALITATIVA',
      unidade: null,
      parametroPlanejado: null,
      valorAlcancado: null,
      percentual: null,
      alcance: 'CUMPRIDA',
      justificativa: null,
    }),
  ],
};

describe('documento do relatório em PDF (RF37, CA-05b.1)', () => {
  it('leva identificação, sumário, metas, justificativas e a marca da versão sem evidências', () => {
    const text = JSON.stringify(buildReportDocument(REPORT).content);

    expect(text).toContain('Relatório de Execução do Objeto');
    expect(text).toContain(
      'Parceria · Secretaria de Cultura do DF · processo 00150-00009999/2025-01',
    );
    expect(text).toContain('P01 — Oficinas Culturais no Setor');
    expect(text).toContain('01/01/2025 a 30/06/2025');
    expect(text).toContain('Beatriz Gestão, em 02/07/2025, 14:30');
    expect(text).toContain('80,5 participantes');
    expect(text).toContain('80,5%');
    expect(text).toContain('Parcialmente cumprida');
    expect(text).toContain('Resultado em 15/06/2025: ');
    expect(text).toContain('Calendário reduzido pela reforma do galpão.');
    expect(text).not.toContain('Retifica');
  });

  it('numera a etapa dentro da meta, como no plano', () => {
    const text = JSON.stringify(buildReportDocument(REPORT).content);

    expect(text).toContain('Meta 2.1. Formar jovens em oficinas artísticas');
    expect(text).toContain('1. Formar jovens em oficinas artísticas');
  });

  it('conta as metas por alcance no sumário', () => {
    const text = JSON.stringify(buildReportDocument(REPORT).content);
    expect(text).toContain('"Cumprida",{"text":"1"');
    expect(text).toContain('"Parcialmente cumprida",{"text":"1"');
    expect(text).toContain('"Não cumprida",{"text":"0"');
    expect(text).toContain('{"text":"Metas apuradas","bold":true},{"text":"2"');
  });

  it('na retificação, mostra a versão anterior e o motivo', () => {
    const text = JSON.stringify(
      buildReportDocument({
        ...REPORT,
        versao: 2,
        versaoAnterior: 1,
        motivoRetificacao: 'Inclusão de comprovação consolidada depois do fechamento.',
      }).content,
    );
    expect(text).toContain('a versão 1');
    expect(text).toContain('Inclusão de comprovação consolidada depois do fechamento.');
  });

  it('marca o rodapé e fixa as datas do arquivo na emissão', () => {
    const document = buildReportDocument(REPORT);
    const footer = (document.footer as (page: number, pages: number) => unknown)(2, 3);
    expect(JSON.stringify(footer)).toContain('Versão sem evidências — v1');
    expect(JSON.stringify(footer)).toContain('Página 2 de 3');
    expect(document.info).toMatchObject({
      creationDate: REPORT.criadoEm,
      modDate: REPORT.criadoEm,
    });
  });
});

describe('números da massa com resultados conhecidos no PDF (RNF08)', () => {
  // A mesma massa do teste e2e test/rnf08-integridade.e2e-spec.ts, como sai do relatório emitido.
  const massa: [Partial<ReportGoalItemResponse>, string[]][] = [
    [
      {
        unidade: 'participantes',
        parametroPlanejado: 100,
        valorAlcancado: 100,
        percentual: 100,
        alcance: 'CUMPRIDA',
      },
      ['100 participantes', '100 participantes', '100%', 'Cumprida'],
    ],
    [
      {
        unidade: 'participantes',
        parametroPlanejado: 100,
        valorAlcancado: 125,
        percentual: 125,
        alcance: 'CUMPRIDA',
      },
      ['100 participantes', '125 participantes', '125%', 'Cumprida'],
    ],
    [
      {
        unidade: 'turmas',
        parametroPlanejado: 3,
        valorAlcancado: 2,
        percentual: 66.67,
        alcance: 'PARCIALMENTE_CUMPRIDA',
      },
      ['3 turmas', '2 turmas', '66,67%', 'Parcialmente cumprida'],
    ],
    [
      {
        unidade: 'horas',
        parametroPlanejado: 12.5,
        valorAlcancado: 10,
        percentual: 80,
        alcance: 'PARCIALMENTE_CUMPRIDA',
      },
      ['12,5 horas', '10 horas', '80%', 'Parcialmente cumprida'],
    ],
    [
      {
        unidade: 'apresentações',
        parametroPlanejado: 40,
        valorAlcancado: 0,
        percentual: 0,
        alcance: 'NAO_CUMPRIDA',
      },
      ['40 apresentações', '0 apresentações', '0%', 'Não cumprida'],
    ],
    [
      {
        modalidadeAfericao: 'QUALITATIVA',
        unidade: null,
        parametroPlanejado: null,
        valorAlcancado: null,
        percentual: null,
        alcance: 'PARCIALMENTE_CUMPRIDA',
      },
      ['—', '—', '—', 'Parcialmente cumprida'],
    ],
  ];

  it('a tabela de metas mostra o pactuado, o alcançado, o percentual e o alcance de cada meta', () => {
    const report: ReportForPdf = {
      ...REPORT,
      metas: massa.map(([dados], i) =>
        goal({ id: `item-${i + 1}`, metaOrdem: i + 1, numero: String(i + 1), ...dados }),
      ),
    };
    const content = buildReportDocument(report).content as unknown[];
    type Bloco = { table?: { headerRows?: number; body: unknown[][] } } | null;
    const blocos = (JSON.parse(JSON.stringify(content)) as unknown[]).flat(2) as Bloco[];
    const tabela = blocos.find((bloco) => bloco?.table?.headerRows === 1) as {
      table: { body: unknown[][] };
    };
    const linhas = tabela.table.body
      .slice(1)
      .map((linha) =>
        linha
          .slice(1)
          .map((celula) =>
            typeof celula === 'string' ? celula : (celula as { text: string }).text,
          ),
      );
    expect(linhas).toEqual(massa.map(([, esperado]) => esperado));

    const text = JSON.stringify(content);
    expect(text).toContain('"Cumprida",{"text":"2"');
    expect(text).toContain('"Parcialmente cumprida",{"text":"3"');
    expect(text).toContain('"Não cumprida",{"text":"1"');
    expect(text).toContain('{"text":"Metas apuradas","bold":true},{"text":"6"');
  });
});

describe('gerador do PDF (RNF08)', () => {
  const renderer = new ReportPdfRenderer();

  it('gera um PDF e, para a mesma versão, sempre os mesmos bytes', async () => {
    const first = await renderer.render(buildReportDocument(REPORT));
    const second = await renderer.render(buildReportDocument(REPORT));

    expect(first.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(first.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(second.sha256).toBe(first.sha256);
  });

  it('não busca imagem por URL citada no documento', async () => {
    const document = buildReportDocument(REPORT);
    await expect(
      renderer.render({ ...document, content: [{ image: 'https://exemplo.test/logo.png' }] }),
    ).rejects.toThrow();
  });

  it('justificativa maior que uma pagina continua na pagina seguinte, sem cortar', async () => {
    const longa = 'Calendário reduzido pela reforma do galpão e remarcação das turmas. '.repeat(
      400,
    );
    const pdf = await new ReportPdfRenderer().render(
      buildReportDocument({
        ...REPORT,
        metas: [goal({ metaObjetivo: 'Objetivo longo '.repeat(200), justificativa: longa })],
      }),
    );

    const pages = pdf.body.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? [];
    expect(pages.length).toBeGreaterThan(3);
  });

  it('so le arquivos dentro da pasta das fontes', () => {
    const font = createRequire(import.meta.url).resolve('pdfmake/fonts/Roboto/Roboto-Regular.ttf');
    expect(fontAccessAllowed(font)).toBe(true);
    expect(fontAccessAllowed(join(dirname(font), '..', '..', '..', '..', 'etc', 'passwd'))).toBe(
      false,
    );
    expect(fontAccessAllowed(`${dirname(font)}-evil/Roboto-Regular.ttf`)).toBe(false);
  });
});
