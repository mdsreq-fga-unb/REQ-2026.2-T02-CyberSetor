import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import ExcelJS from 'exceljs';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import {
  AlcanceMeta,
  ModalidadeAfericao,
  OrigemMeta,
  Perfil,
  TipoInstrumento,
} from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const PASSWORD = 'senha longa de quem testa';
const MISSING = '00000000-0000-4000-8000-000000000000';
const FROM = '2025-04-01';
const TO = '2025-06-30';
const FREE_TEXT = 'Lista conferida por Joana Testemunha';

const NAMES: Record<Perfil, string> = {
  PRESIDENCIA_GESTAO: 'Beatriz Gestão',
  NUCLEO_PEDAGOGICO: 'Ana Pedagógica',
  ADMINISTRATIVO_FINANCEIRO: 'Carla Financeiro',
  CONCEDENTE_AUDITORIA: 'Davi Auditoria',
  ADMINISTRACAO_SISTEMA: 'Eva Administração',
  CAPTACAO: 'Fábio Captação',
};

interface ErrorBody {
  code: string;
}

function lines(csv: string): string[] {
  return csv.replace(/^\uFEFF/, '').split('\r\n');
}

describe('Exportação dos dados do projeto em planilha (e2e, HU-13)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  const ids = {} as Record<Perfil, string>;
  let projetoId: string;
  let requisitoId: string;
  let modalidadeId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app, { corsOrigin: '' });
    await app.init();
    prisma = app.get(PrismaService);
    const passwords = app.get(PasswordService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, sessao, atividade_meta, atividade, modalidade, relatorio_meta, relatorio, resultado_meta, meta_requisito, meta, projeto, requisito_instrumento, instrumento, usuario, pessoa, setor RESTART IDENTITY CASCADE',
    );

    const senhaHash = await passwords.hash(PASSWORD);
    for (const perfil of Object.values(Perfil)) {
      const emailLogin = `${perfil.toLowerCase()}@instituto.test`;
      const pessoa = await prisma.pessoa.create({ data: { nome: NAMES[perfil] } });
      const usuario = await prisma.usuario.create({
        data: { pessoaId: pessoa.id, emailLogin, senhaHash, perfil, deveTrocarSenha: false },
      });
      ids[perfil] = usuario.id;
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: emailLogin, senha: PASSWORD })
        .expect(200);
      tokens[perfil] = (res.body as { accessToken: string }).accessToken;
    }
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, participante, atividade_meta, atividade, modalidade, relatorio_meta, relatorio, resultado_meta, meta_requisito, meta, projeto, requisito_instrumento, instrumento RESTART IDENTITY CASCADE',
    );

    const instrumentoId = (
      await prisma.instrumento.create({
        data: {
          tipo: TipoInstrumento.PARCERIA,
          orgaoConcedente: 'Secretaria de Cultura e Economia Criativa do DF',
          numeroProcesso: '00150-00009999/2025-01',
          valorGlobal: '250000.00',
          dataCelebracao: new Date('2024-12-10T00:00:00.000Z'),
          vigenciaInicio: new Date('2025-01-01T00:00:00.000Z'),
          vigenciaFim: new Date('2030-12-31T00:00:00.000Z'),
        },
      })
    ).id;

    projetoId = (
      await prisma.projeto.create({
        data: {
          instrumentoId,
          coordenadorId: ids[Perfil.PRESIDENCIA_GESTAO],
          codigo: 'P01',
          titulo: 'Oficinas Culturais no Setor',
          inicio: new Date('2025-01-01T00:00:00.000Z'),
          fim: new Date('2029-12-31T00:00:00.000Z'),
        },
      })
    ).id;

    requisitoId = (
      await prisma.requisitoInstrumento.create({
        data: {
          instrumentoId,
          referencia: 'Cláusula 3.1',
          descricao: 'Executar formação cultural gratuita para jovens',
        },
      })
    ).id;

    modalidadeId = (
      await prisma.modalidade.create({
        data: { nome: 'Oficina contínua', descricao: 'Encontros regulares' },
      })
    ).id;
  });

  afterAll(async () => {
    await app.close();
  });

  function as(perfil: Perfil) {
    const server = request(app.getHttpServer());
    const auth = `Bearer ${tokens[perfil]}`;
    return {
      get: (path: string) => server.get(path).set('Authorization', auth),
      post: (path: string, body: object) => server.post(path).set('Authorization', auth).send(body),
    };
  }

  function exportPath(query: string, id = projetoId): string {
    return `/v1/projects/${id}/export?${query}`;
  }

  async function createGoal(
    modalidadeAfericao: ModalidadeAfericao = ModalidadeAfericao.QUANTITATIVA,
  ): Promise<string> {
    const quantitativa = modalidadeAfericao === ModalidadeAfericao.QUANTITATIVA;
    const res = await as(Perfil.PRESIDENCIA_GESTAO)
      .post(`/v1/projects/${projetoId}/goals`, {
        origem: quantitativa ? OrigemMeta.EDITAL : OrigemMeta.PROJETO,
        objetivo: quantitativa
          ? 'Formar jovens em oficinas artísticas'
          : 'Promover difusão cultural comunitária',
        descricao: quantitativa
          ? 'Realizar oficinas com 100 participantes'
          : 'Realizar mostra aberta à comunidade',
        requisitoIds: [requisitoId],
        indicador: quantitativa
          ? 'Participantes com frequência mínima de 75%'
          : 'Mostra realizada com registro audiovisual',
        modalidadeAfericao,
        ...(quantitativa ? { parametroPlanejado: '100', unidade: 'participantes' } : {}),
        periodoInicio: '2025-01-10',
        periodoFim: '2025-06-30',
        frequenciaApuracao: 'Semestral',
        formaComprovacao: 'Lista de presença e registro fotográfico',
        responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
      })
      .expect(201);
    return (res.body as { id: string }).id;
  }

  /** Sem indicador nem forma de comprovação: a meta fica em rascunho (RN-02). */
  async function createDraftGoal(): Promise<string> {
    const res = await as(Perfil.PRESIDENCIA_GESTAO)
      .post(`/v1/projects/${projetoId}/goals`, {
        origem: OrigemMeta.INSTITUTO,
        objetivo: 'Ampliar a rede de parceiros culturais',
        descricao: 'Firmar parcerias com coletivos locais',
        requisitoIds: [requisitoId],
        periodoInicio: '2025-01-10',
        periodoFim: '2025-06-30',
      })
      .expect(201);
    expect((res.body as { rascunho: boolean }).rascunho).toBe(true);
    return (res.body as { id: string }).id;
  }

  async function recordResult(
    goalId: string,
    payload: { dataReferencia: string; valorAlcancado?: number; alcance?: AlcanceMeta },
  ): Promise<void> {
    await as(Perfil.NUCLEO_PEDAGOGICO)
      .post(`/v1/goals/${goalId}/results`, { descricao: FREE_TEXT, ...payload })
      .expect(201);
  }

  async function createActivity(data: string, titulo: string, metaIds: string[]): Promise<string> {
    const created = await prisma.atividade.create({
      data: {
        projetoId,
        modalidadeId,
        responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
        titulo,
        data: new Date(`${data}T00:00:00.000Z`),
        horaInicio: new Date('1970-01-01T09:00:00.000Z'),
        horaFim: new Date('1970-01-01T12:00:00.000Z'),
        cargaHorariaMinutos: 150,
        local: 'Galpão Cultural SCS',
        metas: { create: metaIds.map((metaId) => ({ metaId })) },
      },
    });
    return created.id;
  }

  /**
   * Meta quantitativa com resultados antes e dentro do período, qualitativa, uma sem resultado e
   * uma em rascunho.
   */
  async function seedPeriod(): Promise<{ quantitativa: string; qualitativa: string }> {
    const quantitativa = await createGoal();
    const qualitativa = await createGoal(ModalidadeAfericao.QUALITATIVA);
    await createGoal();
    await createDraftGoal();
    await recordResult(quantitativa, { dataReferencia: '2025-03-20', valorAlcancado: 30 });
    await recordResult(quantitativa, { dataReferencia: '2025-05-10', valorAlcancado: 60 });
    await recordResult(quantitativa, { dataReferencia: '2025-06-20', valorAlcancado: 90.5 });
    await recordResult(qualitativa, {
      dataReferencia: '2025-05-05',
      alcance: AlcanceMeta.CUMPRIDA,
    });
    await createActivity('2025-05-12', 'Oficina de música — Turma A', [quantitativa, qualitativa]);
    await createActivity('2025-07-15', 'Oficina fora do período', [quantitativa]);
    return { quantitativa, qualitativa };
  }

  async function markAttendance(atividadeId: string): Promise<void> {
    const mark = async (nome: string, presente: boolean) => {
      const participante = await prisma.participante.create({
        data: { nome, telefone: '61999998888', dataNascimento: new Date('1995-04-10') },
      });
      const inscricao = await prisma.inscricao.create({
        data: {
          atividadeId,
          participanteId: participante.id,
          chaveDuplicidade: `${nome}@exemplo.test`,
          versaoAviso: 'v1',
          avisoApresentadoEm: new Date(),
          autorizaComunicados: false,
          autorizaImagem: false,
        },
      });
      await prisma.presenca.create({
        data: {
          id: randomUUID(),
          atividadeId,
          inscricaoId: inscricao.id,
          presente,
          marcadoEm: new Date(),
          registradoPorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          justificativa: presente ? null : FREE_TEXT,
        },
      });
    };
    await mark('Joana Participante', true);
    await mark('Mateus Faltoso', false);
    await prisma.presenca.create({
      data: {
        id: randomUUID(),
        atividadeId,
        nomeAvulso: 'Visitante Avulso',
        presente: true,
        marcadoEm: new Date(),
        registradoPorId: ids[Perfil.NUCLEO_PEDAGOGICO],
      },
    });
  }

  it('presenças por atividade: nomes só para quem vê nomes, contagem para os demais e total na trilha', async () => {
    const goal = await createGoal();
    const atividadeId = await createActivity('2025-05-12', 'Oficina de música', [goal]);
    await markAttendance(atividadeId);
    const query = `from=${FROM}&to=${TO}&visao=CONSOLIDADA&formato=csv`;

    const nucleo = lines(
      (await as(Perfil.NUCLEO_PEDAGOGICO).get(exportPath(query)).expect(200)).text,
    );
    expect(nucleo).toContain('12/05/2025;Oficina de música;2;1');
    expect(nucleo).toContain('12/05/2025;Oficina de música;Joana Participante;Presente;Não;Não');
    expect(nucleo).toContain('12/05/2025;Oficina de música;Mateus Faltoso;Ausente;Não;Não');
    expect(nucleo).toContain('12/05/2025;Oficina de música;Visitante Avulso;Presente;Sim;Não');

    const financeiro = (
      await as(Perfil.ADMINISTRATIVO_FINANCEIRO).get(exportPath(query)).expect(200)
    ).text;
    expect(lines(financeiro)).toContain('12/05/2025;Oficina de música;2;1');
    expect(financeiro).not.toContain('Presenças nominais');
    for (const nome of ['Joana', 'Mateus', 'Visitante']) {
      expect(financeiro).not.toContain(nome);
    }
    expect(nucleo.join('\n')).not.toContain(FREE_TEXT);

    const trilha = await prisma.trilhaAuditoria.findMany({
      where: { acao: 'PROJECT_DATA_EXPORTED' },
    });
    expect(trilha.map((row) => (row.depois as { presencas: number }).presencas)).toEqual([3, 3]);
  });

  it('exige sessão (401), libera os perfis que consultam projetos e bloqueia os demais (403, seção 8.5.1)', async () => {
    const query = `from=${FROM}&to=${TO}&visao=CONSOLIDADA`;
    await request(app.getHttpServer())
      .get(exportPath(query))
      .set('x-test-user-id', ids[Perfil.PRESIDENCIA_GESTAO])
      .expect(401);

    for (const perfil of [Perfil.CONCEDENTE_AUDITORIA, Perfil.ADMINISTRACAO_SISTEMA]) {
      await as(perfil).get(exportPath(query)).expect(403);
    }
    for (const perfil of [
      Perfil.PRESIDENCIA_GESTAO,
      Perfil.NUCLEO_PEDAGOGICO,
      Perfil.ADMINISTRATIVO_FINANCEIRO,
    ]) {
      await as(perfil).get(exportPath(query)).expect(200);
    }
  });

  it('recusa projeto inexistente (404), período invertido, visão ausente e formato fora da lista (400)', async () => {
    const gestao = as(Perfil.PRESIDENCIA_GESTAO);
    await gestao.get(exportPath(`from=${FROM}&to=${TO}&visao=CONSOLIDADA`, MISSING)).expect(404);

    const invertido = await gestao
      .get(exportPath(`from=${TO}&to=${FROM}&visao=CONSOLIDADA`))
      .expect(400);
    expect((invertido.body as ErrorBody).code).toBe('INVALID_PERIOD');

    await gestao.get(exportPath(`from=${FROM}&to=${TO}`)).expect(400);
    await gestao.get(exportPath(`from=${FROM}&to=${TO}&visao=RESUMIDA`)).expect(400);
    await gestao.get(exportPath(`from=${FROM}&to=${TO}&visao=ANALITICA&formato=pdf`)).expect(400);
    await gestao.get(exportPath(`from=2025-02-30&to=${TO}&visao=ANALITICA`)).expect(400);

    expect(await prisma.trilhaAuditoria.count({ where: { acao: 'PROJECT_DATA_EXPORTED' } })).toBe(
      0,
    );
  });

  it('CA-13.1, CA-13.2, CA-13.5: visão consolidada baixa CSV com legenda, data de corte, metas, resumo e atividades do período', async () => {
    await seedPeriod();

    const res = await as(Perfil.ADMINISTRATIVO_FINANCEIRO)
      .get(exportPath(`from=${FROM}&to=${TO}&visao=CONSOLIDADA&formato=csv`))
      .expect(200);

    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="exportacao-P01-2025-04-01-a-2025-06-30-consolidada.csv"',
    );
    expect(res.text.startsWith('\uFEFF')).toBe(true);

    const all = lines(res.text);
    expect(all).toContain('Projeto;P01 — Oficinas Culturais no Setor');
    expect(all).toContain('Período;01/04/2025 a 30/06/2025');
    expect(all).toContain('Visão das metas;Consolidada');
    expect(all.some((line) => /^Data de corte;\d{2}\/\d{2}\/\d{4} \d{2}:\d{2} /.test(line))).toBe(
      true,
    );
    expect(all).toContain('Legenda');

    // Último resultado até o fim do período, com número em formato brasileiro
    const quantitativa = all.find((line) => line.startsWith('1;Edital;'));
    expect(quantitativa).toContain(';Não;20/06/2025;90,5;100;90,5;Parcialmente cumprida;');
    const qualitativa = all.find((line) => line.startsWith('2;Projeto;'));
    expect(qualitativa).toContain(';Qualitativa;;;10/01/2025;30/06/2025;');
    expect(qualitativa).toContain(';05/05/2025;;;;Cumprida;');
    const semResultado = all.find((line) => line.startsWith('3;Edital;'));
    expect(semResultado).toMatch(/;Não;;;;;;$/);
    // RN-02: a meta em rascunho aparece marcada e fica fora da apuração
    const rascunho = all.find((line) => line.startsWith('4;Instituto;'));
    expect(rascunho).toMatch(/;Sim;;;;;;$/);

    const resumo = all.indexOf('Resumo das metas');
    expect(all.slice(resumo + 2, resumo + 8)).toEqual([
      'Metas no período;4',
      'Cumprida;1',
      'Parcialmente cumprida;1',
      'Não cumprida;0',
      'Sem resultado registrado;1',
      'Em rascunho;1',
    ]);

    expect(all).toContain(
      '12/05/2025;09:00;12:00;2,5;Oficina de música — Turma A;Oficina contínua;Galpão Cultural SCS;Ana Pedagógica;1, 2',
    );
    expect(res.text).not.toContain('Oficina fora do período');
    // CA-13.3 / RNF05: o texto livre do resultado não sai na planilha
    expect(res.text).not.toContain(FREE_TEXT);
  });

  it('CA-13.5: visão analítica traz cada resultado registrado no período, sem o anterior a ele', async () => {
    await seedPeriod();

    const res = await as(Perfil.NUCLEO_PEDAGOGICO)
      .get(exportPath(`from=${FROM}&to=${TO}&visao=ANALITICA`))
      .expect(200);
    expect(res.headers['content-disposition']).toContain('-analitica.csv"');

    const all = lines(res.text);
    expect(all).toContain('Visão das metas;Analítica');
    const quantitativa = all.filter((line) => line.startsWith('1;Edital;'));
    expect(quantitativa).toHaveLength(2);
    expect(quantitativa[0]).toContain(';10/05/2025;60;100;60;Parcialmente cumprida;');
    expect(quantitativa[1]).toContain(';20/06/2025;90,5;100;90,5;Parcialmente cumprida;');
    expect(res.text).not.toContain('20/03/2025');
    expect(all.filter((line) => line.startsWith('3;Edital;'))).toHaveLength(1);
    // Meta em rascunho não busca resultados: sai numa linha só, sem resultado
    const rascunho = all.filter((line) => line.startsWith('4;Instituto;'));
    expect(rascunho).toHaveLength(1);
    expect(rascunho[0]).toMatch(/;Sim;;;;;;$/);
    expect(all).not.toContain('Resumo das metas');
  });

  it('metas e etapas saem na ordem do plano quando só a etapa entra no período, no CSV e no XLSX', async () => {
    await createGoal();
    const foraDoPeriodo = await createGoal();
    await createGoal();
    await prisma.meta.update({
      where: { id: foraDoPeriodo },
      data: { periodoFim: new Date('2025-02-28T00:00:00.000Z') },
    });
    await as(Perfil.PRESIDENCIA_GESTAO)
      .post(`/v1/goals/${foraDoPeriodo}/steps`, { linhas: ['Ensaios abertos'] })
      .expect(201);
    const query = `from=${FROM}&to=${TO}&visao=CONSOLIDADA`;
    const numero = /^\d+(\.\d+)*$/;

    const csv = await as(Perfil.PRESIDENCIA_GESTAO)
      .get(exportPath(`${query}&formato=csv`))
      .expect(200);
    expect(
      lines(csv.text)
        .map((line) => line.split(';')[0])
        .filter((first) => numero.test(first)),
    ).toEqual(['1', '2.1', '3']);

    const xlsx = await as(Perfil.PRESIDENCIA_GESTAO)
      .get(exportPath(`${query}&formato=xlsx`))
      .buffer(true)
      .parse((response, done) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(xlsx.body as Parameters<ExcelJS.Xlsx['load']>[0]);
    const primeiras: string[] = [];
    workbook.getWorksheet('Exportação')?.eachRow((row) => {
      const first = row.getCell(1).value;
      if (typeof first === 'string' && numero.test(first)) primeiras.push(first);
    });
    expect(primeiras).toEqual(['1', '2.1', '3']);
  });

  it('CA-13.6: período sem registro gera o arquivo com a legenda, a data de corte e a indicação', async () => {
    const res = await as(Perfil.PRESIDENCIA_GESTAO)
      .get(exportPath('from=2026-01-01&to=2026-01-31&visao=CONSOLIDADA'))
      .expect(200);

    const all = lines(res.text);
    expect(all.some((line) => line.startsWith('Data de corte;'))).toBe(true);
    expect(all).toContain('Legenda');
    expect(all.filter((line) => line === 'Sem registros no período.')).toHaveLength(4);
    expect(all).toContain('Metas no período;0');
  });

  it('CA-13.4: cada exportação fica na trilha de auditoria com autor, data e o recorte, sem texto livre', async () => {
    await seedPeriod();
    const res = await as(Perfil.ADMINISTRATIVO_FINANCEIRO)
      .get(exportPath(`from=${FROM}&to=${TO}&visao=ANALITICA`))
      .expect(200);
    await as(Perfil.PRESIDENCIA_GESTAO)
      .get(exportPath(`from=${FROM}&to=${TO}&visao=CONSOLIDADA`))
      .expect(200);

    const trilha = await prisma.trilhaAuditoria.findMany({
      where: { acao: 'PROJECT_DATA_EXPORTED' },
      orderBy: { criadoEm: 'asc' },
    });
    expect(trilha).toHaveLength(2);
    const [primeira, segunda] = trilha;
    expect(primeira).toMatchObject({
      usuarioId: ids[Perfil.ADMINISTRATIVO_FINANCEIRO],
      entidade: 'projeto',
      entidadeId: projetoId,
      correlationId: String(res.headers['x-correlation-id']),
    });
    expect(primeira?.criadoEm).toBeInstanceOf(Date);
    expect(primeira?.depois).toMatchObject({
      formato: 'CSV',
      visao: 'ANALITICA',
      periodoInicio: FROM,
      periodoFim: TO,
      metas: 4,
      atividades: 1,
    });
    expect(segunda?.usuarioId).toBe(ids[Perfil.PRESIDENCIA_GESTAO]);
    expect(segunda?.depois).toMatchObject({ visao: 'CONSOLIDADA' });
    expect(JSON.stringify(trilha)).not.toContain(FREE_TEXT);
  });

  it('CA-13.1: baixa em XLSX as mesmas linhas do CSV, com números como número, e registra o formato na trilha', async () => {
    await seedPeriod();
    const gestao = as(Perfil.PRESIDENCIA_GESTAO);
    const csv = await gestao
      .get(exportPath(`from=${FROM}&to=${TO}&visao=CONSOLIDADA&formato=csv`))
      .expect(200);
    const res = await gestao
      .get(exportPath(`from=${FROM}&to=${TO}&visao=CONSOLIDADA&formato=xlsx`))
      .buffer(true)
      .parse((response, done) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);

    expect(res.headers['content-type']).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="exportacao-P01-2025-04-01-a-2025-06-30-consolidada.xlsx"',
    );

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(res.body as Parameters<ExcelJS.Xlsx['load']>[0]);
    const sheet = workbook.getWorksheet('Exportação');
    expect(sheet).toBeDefined();
    const texts: string[] = [];
    sheet?.eachRow({ includeEmpty: false }, (row) => {
      const first = row.getCell(1).value;
      texts.push(typeof first === 'string' ? first : '');
    });
    expect(texts).toContain('Legenda');
    expect(texts).toContain('Atividades do período');
    expect(texts.length).toBe(lines(csv.text).filter((line) => line !== '').length);

    let quantitativa: ExcelJS.Row | undefined;
    sheet?.eachRow((row) => {
      if (row.getCell(1).value === '1' && row.getCell(2).value === 'Edital') quantitativa = row;
    });
    expect(quantitativa?.getCell(14).value).toBe(90.5);
    expect(quantitativa?.getCell(16).value).toBe(90.5);
    expect(JSON.stringify(sheet?.getSheetValues())).not.toContain(FREE_TEXT);

    const trilha = await prisma.trilhaAuditoria.findMany({
      where: { acao: 'PROJECT_DATA_EXPORTED' },
      orderBy: { criadoEm: 'asc' },
    });
    expect(trilha.map((entry) => (entry.depois as { formato: string }).formato)).toEqual([
      'CSV',
      'XLSX',
    ]);
  });
});
