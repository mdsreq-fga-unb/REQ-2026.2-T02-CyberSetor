import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { Perfil } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const PASSWORD = 'senha longa de quem testa';

const VALID = {
  tipo: 'EMENDA',
  orgaoConcedente: 'Secretaria de Cultura e Economia Criativa do DF',
  numeroProcesso: '00150-00001234/2026-11',
  valorGlobal: '150000.5',
  dataCelebracao: '2026-03-10',
  vigenciaInicio: '2026-04-01',
  vigenciaFim: '2027-03-31',
};

interface InstrumentBody {
  id: string;
  versao: number;
  valorGlobal: string;
  vigenciaFim: string;
  orgaoConcedente: string;
  nome: string | null;
  codigo: string | null;
  numeroInstrumento: string | null;
  situacao: string;
  situacaoObservacao: string | null;
  situacaoPrevisao: string | null;
  situacaoDesde: string;
}

interface SavedBody {
  instrumento: InstrumentBody;
  numeroProcessoRepetido: boolean;
}

describe('Instrumentos de parceria (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  const ids = {} as Record<Perfil, string>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app, { corsOrigin: '' });
    await app.init();
    prisma = app.get(PrismaService);
    const passwords = app.get(PasswordService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, sessao, meta_requisito, meta, projeto, requisito_instrumento, instrumento, usuario, pessoa, setor RESTART IDENTITY CASCADE',
    );
    const senhaHash = await passwords.hash(PASSWORD);
    for (const perfil of Object.values(Perfil)) {
      const emailLogin = `${perfil.toLowerCase()}@instituto.test`;
      const pessoa = await prisma.pessoa.create({ data: { nome: perfil } });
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
      'TRUNCATE TABLE trilha_auditoria, meta_requisito, meta, projeto, requisito_instrumento, instrumento RESTART IDENTITY CASCADE',
    );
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
      patch: (path: string, body: object) =>
        server.patch(path).set('Authorization', auth).send(body),
    };
  }

  async function created(body: object = VALID): Promise<SavedBody> {
    const res = await as(Perfil.PRESIDENCIA_GESTAO).post('/v1/instruments', body).expect(201);
    return res.body as SavedBody;
  }

  it('cadastra o instrumento com valor em reais e datas sem horario, e grava a trilha', async () => {
    const { instrumento, numeroProcessoRepetido } = await created();

    expect(instrumento).toMatchObject({
      versao: 1,
      valorGlobal: '150000.50',
      vigenciaFim: '2027-03-31',
      ativo: true,
      documentoFormalEm: null,
    });
    expect(numeroProcessoRepetido).toBe(false);

    const trilha = await prisma.trilhaAuditoria.findMany({ where: { entidadeId: instrumento.id } });
    expect(trilha).toHaveLength(1);
    expect(trilha[0]).toMatchObject({
      acao: 'INSTRUMENT_CREATED',
      usuarioId: ids[Perfil.PRESIDENCIA_GESTAO],
      depois: expect.objectContaining({ valorGlobal: '150000.50' }) as unknown,
    });
  });

  it.each([
    ['campo obrigatorio ausente', { ...VALID, orgaoConcedente: '   ' }],
    ['tipo fora da lista', { ...VALID, tipo: 'CONTRATO' }],
    ['valor com tres casas', { ...VALID, valorGlobal: '10.123' }],
    ['valor zero', { ...VALID, valorGlobal: '0' }],
    ['data inexistente', { ...VALID, vigenciaFim: '2027-02-30' }],
    ['vigencia invertida', { ...VALID, vigenciaFim: '2026-03-31' }],
    ['campo desconhecido', { ...VALID, ativo: false }],
    ['situacao na criacao', { ...VALID, situacao: 'TRAVADO' }],
    ['nome longo', { ...VALID, nome: 'x'.repeat(201) }],
    ['codigo longo', { ...VALID, codigo: 'x'.repeat(41) }],
    ['numero do instrumento longo', { ...VALID, numeroInstrumento: 'x'.repeat(61) }],
  ])('recusa %s com 400', async (_caso, body) => {
    await as(Perfil.PRESIDENCIA_GESTAO).post('/v1/instruments', body).expect(400);
    expect(await prisma.instrumento.count()).toBe(0);
  });

  it('aceita numero de processo repetido e avisa', async () => {
    await created();
    const segundo = await created({ ...VALID, orgaoConcedente: 'Ministério da Cultura' });

    expect(segundo.numeroProcessoRepetido).toBe(true);
  });

  it('edita com a versao lida, registra so o que mudou e recusa versao antiga com 409', async () => {
    const { instrumento } = await created();
    const path = `/v1/instruments/${instrumento.id}`;

    const res = await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(path, { versao: 1, vigenciaFim: '2027-06-30' })
      .expect(200);
    expect((res.body as SavedBody).instrumento).toMatchObject({
      versao: 2,
      vigenciaFim: '2027-06-30',
    });

    const edicao = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_UPDATED' },
    });
    expect(edicao.antes).toEqual({ vigenciaFim: '2027-03-31' });
    expect(edicao.depois).toEqual({ vigenciaFim: '2027-06-30' });

    const conflito = await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(path, { versao: 1, orgaoConcedente: 'Outro órgão' })
      .expect(409);
    expect((conflito.body as { code: string }).code).toBe('VERSION_CONFLICT');
  });

  it('edicao que inverte a vigencia e recusada', async () => {
    const { instrumento } = await created();

    await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(`/v1/instruments/${instrumento.id}`, { versao: 1, vigenciaInicio: '2028-01-01' })
      .expect(400);
  });

  it('consulta por perfil conforme a matriz da secao 8.5.1', async () => {
    const { instrumento } = await created();

    for (const perfil of [Perfil.NUCLEO_PEDAGOGICO, Perfil.ADMINISTRATIVO_FINANCEIRO]) {
      await as(perfil).get('/v1/instruments').expect(200);
      await as(perfil).get(`/v1/instruments/${instrumento.id}`).expect(200);
      await as(perfil).post('/v1/instruments', VALID).expect(403);
      await as(perfil).patch(`/v1/instruments/${instrumento.id}`, { versao: 1 }).expect(403);
    }
    for (const perfil of [Perfil.CONCEDENTE_AUDITORIA, Perfil.ADMINISTRACAO_SISTEMA]) {
      await as(perfil).get('/v1/instruments').expect(403);
      await as(perfil).get(`/v1/instruments/${instrumento.id}`).expect(403);
      await as(perfil).post('/v1/instruments', VALID).expect(403);
      await as(perfil).patch(`/v1/instruments/${instrumento.id}`, { versao: 1 }).expect(403);
    }
    expect(await prisma.instrumento.count()).toBe(1);
  });

  it('a captacao le a lista e a ficha e cria; nao edita a ficha nem ve o que esta dentro', async () => {
    const { instrumento } = await created();
    const projeto = await prisma.projeto.create({
      data: {
        instrumentoId: instrumento.id,
        coordenadorId: ids[Perfil.PRESIDENCIA_GESTAO],
        codigo: 'P01',
        titulo: 'Escola Carnavalesca',
        inicio: new Date('2026-04-01T00:00:00.000Z'),
        fim: new Date('2027-03-31T00:00:00.000Z'),
      },
    });
    const captacao = as(Perfil.CAPTACAO);

    await captacao.get('/v1/instruments').expect(200);
    await captacao.get(`/v1/instruments/${instrumento.id}`).expect(200);
    const novo = await captacao
      .post('/v1/instruments', { ...VALID, nome: 'Edital de carnaval 2027' })
      .expect(201);
    const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { entidadeId: (novo.body as SavedBody).instrumento.id },
    });
    expect(trilha.usuarioId).toBe(ids[Perfil.CAPTACAO]);

    await captacao.patch(`/v1/instruments/${instrumento.id}`, { versao: 1 }).expect(403);
    for (const path of [
      `/v1/instruments/${instrumento.id}/document`,
      `/v1/instruments/${instrumento.id}/projects`,
      `/v1/instruments/${instrumento.id}/requirements`,
      `/v1/projects/${projeto.id}`,
      `/v1/projects/${projeto.id}/overview`,
      `/v1/projects/${projeto.id}/goals`,
      `/v1/projects/${projeto.id}/activities`,
      `/v1/projects/${projeto.id}/files`,
      `/v1/projects/${projeto.id}/reports`,
      `/v1/projects/${projeto.id}/timeline`,
      '/v1/sectors',
      '/v1/modalities',
      '/v1/participants',
    ]) {
      await captacao.get(path).expect(403);
    }
    await captacao
      .post(`/v1/instruments/${instrumento.id}/projects`, {
        codigo: 'P02',
        titulo: 'Outra parte',
        coordenadorId: ids[Perfil.PRESIDENCIA_GESTAO],
        inicio: '2026-04-01',
        fim: '2026-12-31',
      })
      .expect(403);
  });

  it('conflito de versao nao grava nada', async () => {
    const { instrumento } = await created();
    const path = `/v1/instruments/${instrumento.id}`;
    await as(Perfil.PRESIDENCIA_GESTAO).patch(path, { versao: 1, vigenciaFim: '2027-06-30' });

    await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(path, { versao: 1, orgaoConcedente: 'Outro órgão' })
      .expect(409);

    const row = await prisma.instrumento.findUniqueOrThrow({ where: { id: instrumento.id } });
    expect(row).toMatchObject({ versao: 2, orgaoConcedente: VALID.orgaoConcedente });
    expect(
      await prisma.trilhaAuditoria.count({
        where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_UPDATED' },
      }),
    ).toBe(1);
  });

  it.each([
    ['tipo', { tipo: null }],
    ['orgao', { orgaoConcedente: null }],
    ['processo', { numeroProcesso: null }],
    ['valor', { valorGlobal: null }],
    ['data', { vigenciaFim: null }],
  ])('campo nulo na edicao (%s) e recusado com 400', async (_campo, body) => {
    const { instrumento } = await created();

    await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(`/v1/instruments/${instrumento.id}`, { versao: 1, ...body })
      .expect(400);
  });

  it('edicao sem mudanca nao sobe a versao nem grava trilha', async () => {
    const { instrumento } = await created();
    const path = `/v1/instruments/${instrumento.id}`;

    const soVersao = await as(Perfil.PRESIDENCIA_GESTAO).patch(path, { versao: 1 }).expect(200);
    const mesmosValores = await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(path, { versao: 1, valorGlobal: '150000.50', vigenciaFim: VALID.vigenciaFim })
      .expect(200);

    expect((soVersao.body as SavedBody).instrumento.versao).toBe(1);
    expect((mesmosValores.body as SavedBody).instrumento.versao).toBe(1);
    expect(
      await prisma.trilhaAuditoria.count({
        where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_UPDATED' },
      }),
    ).toBe(0);
  });

  it('edicao avisa quando o novo numero de processo ja e usado', async () => {
    await created();
    const { instrumento } = await created({ ...VALID, numeroProcesso: '00150-2/2026' });

    const res = await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(`/v1/instruments/${instrumento.id}`, {
        versao: 1,
        numeroProcesso: VALID.numeroProcesso,
      })
      .expect(200);

    expect((res.body as SavedBody).numeroProcessoRepetido).toBe(true);
  });

  it('filtra por ativo e devolve 404 para instrumento inexistente', async () => {
    const { instrumento } = await created();
    await prisma.instrumento.update({ where: { id: instrumento.id }, data: { ativo: false } });

    const ativos = await as(Perfil.PRESIDENCIA_GESTAO)
      .get('/v1/instruments?ativo=true')
      .expect(200);
    const inativos = await as(Perfil.PRESIDENCIA_GESTAO)
      .get('/v1/instruments?ativo=false')
      .expect(200);
    expect(ativos.body).toHaveLength(0);
    expect(inativos.body).toHaveLength(1);

    await as(Perfil.PRESIDENCIA_GESTAO)
      .get('/v1/instruments/00000000-0000-4000-8000-000000000000')
      .expect(404);
  });

  it('cadastra com nome, codigo e numero do instrumento, e comeca em execucao', async () => {
    const { instrumento } = await created({
      ...VALID,
      tipo: 'TERMO_FOMENTO',
      nome: '  Escola Carnavalesca  ',
      codigo: 'INS 061',
      numeroInstrumento: '123/2026',
    });

    expect(instrumento).toMatchObject({
      tipo: 'TERMO_FOMENTO',
      nome: 'Escola Carnavalesca',
      codigo: 'INS 061',
      numeroInstrumento: '123/2026',
      situacao: 'EM_EXECUCAO',
      situacaoObservacao: null,
      situacaoPrevisao: null,
    });
    expect(Number.isNaN(Date.parse(instrumento.situacaoDesde))).toBe(false);
    const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_CREATED' },
    });
    expect(trilha.depois).toMatchObject({
      nome: 'Escola Carnavalesca',
      codigo: 'INS 061',
      numeroInstrumento: '123/2026',
    });

    const lido = await as(Perfil.NUCLEO_PEDAGOGICO)
      .get(`/v1/instruments/${instrumento.id}`)
      .expect(200);
    expect(lido.body).toEqual(instrumento);
  });

  it('aceita os tipos termo de fomento, termo de colaboracao e convenio', async () => {
    for (const tipo of ['TERMO_FOMENTO', 'TERMO_COLABORACAO', 'CONVENIO']) {
      const { instrumento } = await created({ ...VALID, tipo });
      expect(instrumento).toMatchObject({ tipo });
    }
  });

  it('sem nome, codigo e numero do instrumento, devolve nulos', async () => {
    const { instrumento } = await created();

    expect(instrumento).toMatchObject({ nome: null, codigo: null, numeroInstrumento: null });
  });

  it('recusa codigo repetido sem diferenciar maiusculas com 409, na criacao e na edicao', async () => {
    await created({ ...VALID, codigo: 'INS 061' });

    const repetido = await as(Perfil.PRESIDENCIA_GESTAO)
      .post('/v1/instruments', { ...VALID, codigo: 'ins 061' })
      .expect(409);
    expect((repetido.body as { code: string }).code).toBe('INSTRUMENT_CODE_TAKEN');
    expect(await prisma.instrumento.count()).toBe(1);

    const { instrumento } = await created({ ...VALID, codigo: 'INS 062' });
    const edicao = await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(`/v1/instruments/${instrumento.id}`, { versao: 1, codigo: 'Ins 061' })
      .expect(409);
    expect((edicao.body as { code: string }).code).toBe('INSTRUMENT_CODE_TAKEN');
    const row = await prisma.instrumento.findUniqueOrThrow({ where: { id: instrumento.id } });
    expect(row).toMatchObject({ versao: 1, codigo: 'INS 062' });
  });

  it('instrumentos sem codigo nao conflitam entre si', async () => {
    await created();
    await created({ ...VALID, codigo: null });

    expect(await prisma.instrumento.count()).toBe(2);
  });

  it('edita nome, codigo e numero do instrumento, limpa com nulo e registra so o que mudou', async () => {
    const { instrumento } = await created({ ...VALID, nome: 'Escola Carnavalesca' });
    const path = `/v1/instruments/${instrumento.id}`;

    const res = await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(path, { versao: 1, codigo: 'INS 061', numeroInstrumento: '45/2026' })
      .expect(200);
    expect((res.body as SavedBody).instrumento).toMatchObject({
      versao: 2,
      nome: 'Escola Carnavalesca',
      codigo: 'INS 061',
      numeroInstrumento: '45/2026',
    });
    const primeira = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_UPDATED' },
    });
    expect(primeira.antes).toEqual({ codigo: null, numeroInstrumento: null });
    expect(primeira.depois).toEqual({ codigo: 'INS 061', numeroInstrumento: '45/2026' });

    const limpa = await as(Perfil.PRESIDENCIA_GESTAO)
      .patch(path, { versao: 2, nome: null, codigo: 'INS 061' })
      .expect(200);
    expect((limpa.body as SavedBody).instrumento).toMatchObject({
      versao: 3,
      nome: null,
      codigo: 'INS 061',
    });
    const trilha = await prisma.trilhaAuditoria.findMany({
      where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_UPDATED' },
    });
    expect(trilha.map((linha) => [linha.antes, linha.depois])).toEqual(
      expect.arrayContaining([[{ nome: 'Escola Carnavalesca' }, { nome: null }]]) as unknown,
    );
    expect(trilha).toHaveLength(2);
  });

  describe('situacao do instrumento', () => {
    const situation = (id: string) => `/v1/instruments/${id}/situation`;

    it('muda a situacao com observacao e previsao, sobe a versao e grava antes e depois', async () => {
      const { instrumento } = await created();

      const res = await as(Perfil.PRESIDENCIA_GESTAO)
        .patch(situation(instrumento.id), {
          versao: 1,
          situacao: 'AGUARDANDO_RECURSO',
          observacao: '  Aguardando o repasse da primeira parcela  ',
          previsao: '2026-12-15',
        })
        .expect(200);

      const body = res.body as InstrumentBody;
      expect(body).toMatchObject({
        id: instrumento.id,
        versao: 2,
        situacao: 'AGUARDANDO_RECURSO',
        situacaoObservacao: 'Aguardando o repasse da primeira parcela',
        situacaoPrevisao: '2026-12-15',
      });
      expect(Date.parse(body.situacaoDesde)).toBeGreaterThanOrEqual(
        Date.parse(instrumento.situacaoDesde),
      );
      const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
        where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_SITUATION_CHANGED' },
      });
      expect(trilha).toMatchObject({
        entidade: 'instrumento',
        usuarioId: ids[Perfil.PRESIDENCIA_GESTAO],
      });
      expect(trilha.antes).toEqual({
        situacao: 'EM_EXECUCAO',
        situacaoObservacao: null,
        situacaoPrevisao: null,
        situacaoDesde: instrumento.situacaoDesde,
      });
      expect(trilha.depois).toEqual({
        situacao: 'AGUARDANDO_RECURSO',
        situacaoObservacao: 'Aguardando o repasse da primeira parcela',
        situacaoPrevisao: '2026-12-15',
        situacaoDesde: body.situacaoDesde,
      });
    });

    it('so a observacao mudou: mantem a data da situacao e registra so a observacao', async () => {
      const { instrumento } = await created();
      const path = situation(instrumento.id);
      const travado = (
        await as(Perfil.PRESIDENCIA_GESTAO)
          .patch(path, { versao: 1, situacao: 'TRAVADO', observacao: 'Prestação pendente' })
          .expect(200)
      ).body as InstrumentBody;

      const res = await as(Perfil.PRESIDENCIA_GESTAO)
        .patch(path, { versao: 2, situacao: 'TRAVADO', observacao: 'Aguardando parecer' })
        .expect(200);

      expect(res.body).toMatchObject({
        versao: 3,
        situacao: 'TRAVADO',
        situacaoObservacao: 'Aguardando parecer',
        situacaoDesde: travado.situacaoDesde,
      });
      const trilha = await prisma.trilhaAuditoria.findMany({
        where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_SITUATION_CHANGED' },
      });
      expect(trilha).toHaveLength(2);
      expect(trilha.map((linha) => [linha.antes, linha.depois])).toEqual(
        expect.arrayContaining([
          [
            { situacaoObservacao: 'Prestação pendente' },
            { situacaoObservacao: 'Aguardando parecer' },
          ],
        ]) as unknown,
      );
    });

    it('nulo limpa a observacao e a previsao', async () => {
      const { instrumento } = await created();
      const path = situation(instrumento.id);
      await as(Perfil.PRESIDENCIA_GESTAO)
        .patch(path, {
          versao: 1,
          situacao: 'TRAVADO',
          observacao: 'Prestação pendente',
          previsao: '2026-12-15',
        })
        .expect(200);

      const res = await as(Perfil.PRESIDENCIA_GESTAO)
        .patch(path, { versao: 2, situacao: 'EM_EXECUCAO', observacao: null, previsao: null })
        .expect(200);

      expect(res.body).toMatchObject({
        versao: 3,
        situacao: 'EM_EXECUCAO',
        situacaoObservacao: null,
        situacaoPrevisao: null,
      });
    });

    it('a mesma situacao sem mudanca nao sobe a versao nem grava trilha', async () => {
      const { instrumento } = await created();

      const res = await as(Perfil.PRESIDENCIA_GESTAO)
        .patch(situation(instrumento.id), { versao: 1, situacao: 'EM_EXECUCAO' })
        .expect(200);

      expect((res.body as InstrumentBody).versao).toBe(1);
      expect(
        await prisma.trilhaAuditoria.count({ where: { acao: 'INSTRUMENT_SITUATION_CHANGED' } }),
      ).toBe(0);
    });

    it('recusa versao antiga com 409, sem gravar', async () => {
      const { instrumento } = await created();
      await as(Perfil.PRESIDENCIA_GESTAO)
        .patch(`/v1/instruments/${instrumento.id}`, { versao: 1, vigenciaFim: '2027-06-30' })
        .expect(200);

      const conflito = await as(Perfil.PRESIDENCIA_GESTAO)
        .patch(situation(instrumento.id), { versao: 1, situacao: 'TRAVADO' })
        .expect(409);

      expect((conflito.body as { code: string }).code).toBe('VERSION_CONFLICT');
      const row = await prisma.instrumento.findUniqueOrThrow({ where: { id: instrumento.id } });
      expect(row).toMatchObject({ versao: 2, situacao: 'EM_EXECUCAO' });
      expect(
        await prisma.trilhaAuditoria.count({ where: { acao: 'INSTRUMENT_SITUATION_CHANGED' } }),
      ).toBe(0);
    });

    it.each([
      ['situacao fora da lista', { versao: 1, situacao: 'PARADO' }],
      ['situacao ausente', { versao: 1 }],
      ['versao ausente', { situacao: 'TRAVADO' }],
      ['previsao em outro formato', { versao: 1, situacao: 'TRAVADO', previsao: '15/12/2026' }],
      ['previsao inexistente', { versao: 1, situacao: 'TRAVADO', previsao: '2026-02-30' }],
      ['observacao longa', { versao: 1, situacao: 'TRAVADO', observacao: 'x'.repeat(501) }],
      ['campo desconhecido', { versao: 1, situacao: 'TRAVADO', nome: 'Outro' }],
    ])('recusa %s com 400', async (_caso, body) => {
      const { instrumento } = await created();

      await as(Perfil.PRESIDENCIA_GESTAO).patch(situation(instrumento.id), body).expect(400);

      const row = await prisma.instrumento.findUniqueOrThrow({ where: { id: instrumento.id } });
      expect(row).toMatchObject({ versao: 1, situacao: 'EM_EXECUCAO' });
    });

    it('a administracao do sistema muda a situacao; os demais perfis recebem 403', async () => {
      const { instrumento } = await created();

      const res = await as(Perfil.ADMINISTRACAO_SISTEMA)
        .patch(situation(instrumento.id), { versao: 1, situacao: 'TRAVADO' })
        .expect(200);
      expect(res.body).toMatchObject({ versao: 2, situacao: 'TRAVADO' });
      const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
        where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_SITUATION_CHANGED' },
      });
      expect(trilha.usuarioId).toBe(ids[Perfil.ADMINISTRACAO_SISTEMA]);

      for (const perfil of [
        Perfil.NUCLEO_PEDAGOGICO,
        Perfil.ADMINISTRATIVO_FINANCEIRO,
        Perfil.CONCEDENTE_AUDITORIA,
      ]) {
        await as(perfil)
          .patch(situation(instrumento.id), { versao: 2, situacao: 'EM_EXECUCAO' })
          .expect(403);
      }
      const row = await prisma.instrumento.findUniqueOrThrow({ where: { id: instrumento.id } });
      expect(row).toMatchObject({ versao: 2, situacao: 'TRAVADO' });
    });

    it('a captacao acompanha as situacoes antes da execucao', async () => {
      const { instrumento } = await created();
      const path = situation(instrumento.id);
      let versao = 1;

      for (const situacao of ['APLICADO', 'APROVADO', 'CONTA_ABERTA', 'AGUARDANDO_RECURSO']) {
        const res = await as(Perfil.CAPTACAO).patch(path, { versao, situacao }).expect(200);
        versao += 1;
        expect(res.body).toMatchObject({ versao, situacao });
      }

      const trilha = await prisma.trilhaAuditoria.findMany({
        where: { entidadeId: instrumento.id, acao: 'INSTRUMENT_SITUATION_CHANGED' },
        orderBy: { criadoEm: 'asc' },
      });
      const situacaoDe = (json: unknown) => (json as { situacao: string }).situacao;
      expect(
        trilha.map((row) => [row.usuarioId, situacaoDe(row.antes), situacaoDe(row.depois)]),
      ).toEqual([
        [ids[Perfil.CAPTACAO], 'EM_EXECUCAO', 'APLICADO'],
        [ids[Perfil.CAPTACAO], 'APLICADO', 'APROVADO'],
        [ids[Perfil.CAPTACAO], 'APROVADO', 'CONTA_ABERTA'],
        [ids[Perfil.CAPTACAO], 'CONTA_ABERTA', 'AGUARDANDO_RECURSO'],
      ]);
    });

    it('instrumento inexistente devolve 404', async () => {
      await as(Perfil.PRESIDENCIA_GESTAO)
        .patch(situation('00000000-0000-4000-8000-000000000000'), {
          versao: 1,
          situacao: 'TRAVADO',
        })
        .expect(404);
    });
  });
});
