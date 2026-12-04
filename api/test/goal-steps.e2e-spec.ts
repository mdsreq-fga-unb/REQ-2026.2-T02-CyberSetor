import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { Perfil, TipoInstrumento } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const PASSWORD = 'senha longa de quem testa';
const MISSING = '00000000-0000-4000-8000-000000000000';

interface GoalBody {
  id: string;
  versao: number;
  projetoId: string;
  ordem: number;
  metaPaiId: string | null;
  numero: string;
  origem: string;
  objetivo: string;
  descricao: string;
  rascunho: boolean;
  camposFaltantes: string[];
}

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const LEAF = {
  indicador: 'Ensaios realizados',
  modalidadeAfericao: 'QUANTITATIVA',
  parametroPlanejado: '4',
  unidade: 'ensaios',
  periodoInicio: '2025-02-01',
  periodoFim: '2025-05-31',
  formaComprovacao: 'Lista de presença e fotos',
};

describe('Etapas da meta (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  let instrumentoId: string;
  let projetoId: string;
  let outroProjetoId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app, { corsOrigin: '' });
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, sessao, instrumento, usuario, pessoa, setor RESTART IDENTITY CASCADE',
    );
    const senhaHash = await app.get(PasswordService).hash(PASSWORD);
    for (const perfil of Object.values(Perfil)) {
      const emailLogin = `${perfil.toLowerCase()}@instituto.test`;
      const pessoa = await prisma.pessoa.create({ data: { nome: `Pessoa ${perfil}` } });
      await prisma.usuario.create({
        data: { pessoaId: pessoa.id, emailLogin, senhaHash, perfil, deveTrocarSenha: false },
      });
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: emailLogin, senha: PASSWORD })
        .expect(200);
      tokens[perfil] = (res.body as { accessToken: string }).accessToken;
    }
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, relatorio_meta, relatorio_pdf, relatorio, resultado_meta, meta_requisito, meta, projeto, requisito_instrumento, instrumento RESTART IDENTITY CASCADE',
    );
    instrumentoId = (
      await prisma.instrumento.create({
        data: {
          tipo: TipoInstrumento.TERMO_FOMENTO,
          orgaoConcedente: 'Secretaria de Cultura',
          numeroProcesso: '00150-00001234/2024-11',
          valorGlobal: '150000.00',
          dataCelebracao: day('2024-11-10'),
          vigenciaInicio: day('2025-01-01'),
          vigenciaFim: day('2025-12-31'),
        },
      })
    ).id;
    const coordenador = await prisma.usuario.findFirstOrThrow({
      where: { perfil: Perfil.PRESIDENCIA_GESTAO },
    });
    const projeto = (codigo: string) =>
      prisma.projeto.create({
        data: {
          instrumentoId,
          coordenadorId: coordenador.id,
          codigo,
          titulo: 'Escola Carnavalesca',
          inicio: day('2025-01-01'),
          fim: day('2025-12-31'),
        },
      });
    projetoId = (await projeto('P01')).id;
    outroProjetoId = (await projeto('P02')).id;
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

  const gestao = () => as(Perfil.PRESIDENCIA_GESTAO);

  async function goal(
    objetivo: string,
    projeto = projetoId,
    extra: object = {},
  ): Promise<GoalBody> {
    const res = await gestao()
      .post(`/v1/projects/${projeto}/goals`, {
        origem: 'EDITAL',
        objetivo,
        descricao: `Descrição de ${objetivo}`,
        ...extra,
      })
      .expect(201);
    return res.body as GoalBody;
  }

  function steps(id: string, linhas: string[], perfil: Perfil = Perfil.PRESIDENCIA_GESTAO) {
    return as(perfil).post(`/v1/goals/${id}/steps`, { linhas });
  }

  it('cria uma etapa por linha, sem o numero do quadro, e numera pela ordem', async () => {
    const mae = await goal('Desfile da escola');

    const res = await steps(mae.id, [
      'Etapa 1.1 - Ensaios abertos na quadra',
      '',
      '1.2) Confecção das fantasias',
      '1.3: Desfile na Esplanada',
    ]).expect(201);
    const criadas = res.body as GoalBody[];

    expect(
      criadas.map(({ numero, objetivo, metaPaiId, origem }) => [
        numero,
        objetivo,
        metaPaiId,
        origem,
      ]),
    ).toEqual([
      ['1.1', 'Ensaios abertos na quadra', mae.id, 'EDITAL'],
      ['1.2', 'Confecção das fantasias', mae.id, 'EDITAL'],
      ['1.3', 'Desfile na Esplanada', mae.id, 'EDITAL'],
    ]);
    expect(criadas.every((etapa) => etapa.rascunho && etapa.projetoId === projetoId)).toBe(true);
    const trilha = await prisma.trilhaAuditoria.findMany({
      where: { acao: 'GOAL_CREATED', entidadeId: { in: criadas.map(({ id }) => id) } },
    });
    expect(trilha).toHaveLength(3);
    expect(trilha[0].depois).toMatchObject({ projetoId, metaPaiId: mae.id });

    const mais = await steps(mae.id, ['Etapa 1.4 - Avaliação']).expect(201);
    expect((mais.body as GoalBody[])[0].numero).toBe('1.4');
  });

  it('a lista continua plana, com cada meta seguida das etapas, e a meta com etapas sai do rascunho', async () => {
    const primeira = await goal('Desfile da escola');
    const segunda = await goal('Formação de ritmistas');
    await steps(segunda.id, ['Oficina de bateria']).expect(201);
    await steps(primeira.id, ['Ensaios', 'Desfile']).expect(201);
    const terceira = await goal('Mostra final');

    const res = await gestao().get(`/v1/projects/${projetoId}/goals`).expect(200);
    const metas = res.body as GoalBody[];

    expect(metas.map(({ numero, metaPaiId }) => [numero, metaPaiId])).toEqual([
      ['1', null],
      ['1.1', primeira.id],
      ['1.2', primeira.id],
      ['2', null],
      ['2.1', segunda.id],
      ['3', null],
    ]);
    expect(metas[0]).toMatchObject({ rascunho: false, camposFaltantes: [] });
    expect(metas[1].rascunho).toBe(true);
    expect(metas.find(({ id }) => id === terceira.id)?.rascunho).toBe(true);
  });

  it('cria a etapa pela rota de metas, so dentro do mesmo projeto', async () => {
    const mae = await goal('Desfile da escola');
    const deOutroProjeto = await goal('Outra meta', outroProjetoId);

    const etapa = await goal('Ensaios abertos', projetoId, { metaPaiId: mae.id, ...LEAF });
    expect(etapa).toMatchObject({ metaPaiId: mae.id, numero: '1.1', rascunho: false });

    const fora = await gestao()
      .post(`/v1/projects/${projetoId}/goals`, {
        origem: 'EDITAL',
        objetivo: 'Etapa perdida',
        descricao: 'Etapa perdida',
        metaPaiId: deOutroProjeto.id,
      })
      .expect(400);
    expect((fora.body as { code: string }).code).toBe('PARENT_GOAL_OUTSIDE_PROJECT');
    const proxima = await goal('Mostra final');
    expect(proxima.numero).toBe('2');
  });

  it('etapa nao tem etapas e meta com resultado nao se divide', async () => {
    const mae = await goal('Desfile da escola');
    const [etapa] = (await steps(mae.id, ['Ensaios']).expect(201)).body as GoalBody[];

    const neta = await steps(etapa.id, ['Ensaio de canto']).expect(409);
    expect((neta.body as { code: string }).code).toBe('STEP_CANNOT_HAVE_STEPS');
    const viaMetas = await gestao()
      .post(`/v1/projects/${projetoId}/goals`, {
        origem: 'EDITAL',
        objetivo: 'Ensaio de canto',
        descricao: 'Ensaio de canto',
        metaPaiId: etapa.id,
      })
      .expect(409);
    expect((viaMetas.body as { code: string }).code).toBe('STEP_CANNOT_HAVE_STEPS');

    const comResultado = await goal('Formação de ritmistas', projetoId, LEAF);
    await gestao()
      .post(`/v1/goals/${comResultado.id}/results`, {
        dataReferencia: '2025-03-31',
        descricao: 'Dois ensaios feitos',
        valorAlcancado: 2,
      })
      .expect(201);
    const dividida = await steps(comResultado.id, ['Oficina de bateria']).expect(409);
    expect((dividida.body as { code: string }).code).toBe('GOAL_HAS_RESULTS');
    expect(await prisma.meta.count({ where: { metaPaiId: comResultado.id } })).toBe(0);
  });

  it('a meta com etapas nao recebe resultado; a etapa completa recebe', async () => {
    const mae = await goal('Desfile da escola', projetoId, LEAF);
    const [etapa] = (await steps(mae.id, ['Ensaios']).expect(201)).body as GoalBody[];
    const resultado = { dataReferencia: '2025-03-31', descricao: 'Ensaios', valorAlcancado: 4 };

    const recusado = await gestao().post(`/v1/goals/${mae.id}/results`, resultado).expect(409);
    expect((recusado.body as { code: string }).code).toBe('GOAL_HAS_STEPS');

    await gestao()
      .patch(`/v1/goals/${etapa.id}`, { versao: etapa.versao, ...LEAF })
      .expect(200);
    await gestao().post(`/v1/goals/${etapa.id}/results`, resultado).expect(201);
  });

  it('o relatorio apura as etapas e nao pede resultado da meta com etapas', async () => {
    const mae = await goal('Desfile da escola');
    const [etapa, rascunho] = (await steps(mae.id, ['Ensaios', 'Sem dados ainda']).expect(201))
      .body as GoalBody[];
    await gestao()
      .patch(`/v1/goals/${etapa.id}`, { versao: etapa.versao, ...LEAF })
      .expect(200);
    await gestao()
      .post(`/v1/goals/${etapa.id}/results`, {
        dataReferencia: '2025-05-31',
        descricao: 'Quatro ensaios abertos',
        valorAlcancado: 4,
      })
      .expect(201);

    const previa = await gestao()
      .get(`/v1/projects/${projetoId}/report-preview?from=2025-01-01&to=2025-06-30`)
      .expect(200);
    expect(
      (previa.body as { metas: { id: string; numero: string; etapas: number }[] }).metas.map(
        ({ id, numero, etapas }) => [id, numero, etapas],
      ),
    ).toEqual([
      [mae.id, '1', 2],
      [etapa.id, '1.1', 0],
      [rascunho.id, '1.2', 0],
    ]);

    const emitido = await gestao()
      .post(`/v1/projects/${projetoId}/reports/finalize`, { from: '2025-01-01', to: '2025-06-30' })
      .expect(201);
    const metasEmitidas = (
      emitido.body as { metas: { metaId: string; numero: string; posicao: number }[] }
    ).metas;
    expect(metasEmitidas.map(({ metaId, numero, posicao }) => [metaId, numero, posicao])).toEqual([
      [etapa.id, '1.1', 1],
    ]);
    const lista = await gestao().get(`/v1/projects/${projetoId}/reports`).expect(200);
    expect((lista.body as { metas: { numero: string }[] }[])[0].metas[0].numero).toBe('1.1');
  });

  it('a emissao e a retificacao gravam a etapa no lugar da meta dela quando a meta fica fora do periodo', async () => {
    const semEtapas = await goal('Oficina de abertura', projetoId, LEAF);
    const foraDoPeriodo = await goal('Mostra de fim de ano', projetoId, {
      ...LEAF,
      periodoInicio: '2025-08-01',
      periodoFim: '2025-11-30',
    });
    const terceira = await goal('Oficina de encerramento', projetoId, LEAF);
    const [etapa] = (await steps(foraDoPeriodo.id, ['Ensaios']).expect(201)).body as GoalBody[];
    await gestao()
      .patch(`/v1/goals/${etapa.id}`, { versao: etapa.versao, ...LEAF })
      .expect(200);
    for (const { id } of [semEtapas, etapa, terceira]) {
      await gestao()
        .post(`/v1/goals/${id}/results`, {
          dataReferencia: '2025-05-31',
          descricao: 'Quatro ensaios abertos',
          valorAlcancado: 4,
        })
        .expect(201);
    }
    const gravadas = async (relatorioId: string) =>
      (
        await prisma.relatorioMeta.findMany({
          where: { relatorioId },
          orderBy: { posicao: 'asc' },
          select: { metaId: true, numero: true, posicao: true },
        })
      ).map(({ metaId, numero, posicao }) => [metaId, numero, posicao]);
    const naOrdemDoPlano = [
      [semEtapas.id, '1', 1],
      [etapa.id, '2.1', 2],
      [terceira.id, '3', 3],
    ];

    const v1 = (
      await gestao()
        .post(`/v1/projects/${projetoId}/reports/finalize`, {
          from: '2025-01-01',
          to: '2025-06-30',
        })
        .expect(201)
    ).body as { id: string; metas: { numero: string }[] };
    expect(v1.metas.map(({ numero }) => numero)).toEqual(['1', '2.1', '3']);
    expect(await gravadas(v1.id)).toEqual(naOrdemDoPlano);

    const v2 = (
      await gestao()
        .post(`/v1/projects/${projetoId}/reports/${v1.id}/rectify`, {
          motivo: 'Conferência das listas de presença.',
        })
        .expect(201)
    ).body as { id: string; metas: { numero: string }[] };
    expect(v2.metas.map(({ numero }) => numero)).toEqual(['1', '2.1', '3']);
    expect(await gravadas(v2.id)).toEqual(naOrdemDoPlano);
  });

  it('valida as linhas, o perfil e a meta', async () => {
    const mae = await goal('Desfile da escola');

    const vazias = await steps(mae.id, ['', '  ', 'Etapa 1.1 -']).expect(400);
    expect((vazias.body as { code: string }).code).toBe('STEPS_EMPTY');
    await steps(mae.id, []).expect(400);
    await steps(mae.id, ['x'.repeat(501)]).expect(400);
    await gestao().post(`/v1/goals/${mae.id}/steps`, { linhas: 'Ensaios' }).expect(400);
    await steps(MISSING, ['Ensaios']).expect(404);
    for (const perfil of [
      Perfil.NUCLEO_PEDAGOGICO,
      Perfil.ADMINISTRATIVO_FINANCEIRO,
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
      Perfil.CAPTACAO,
    ]) {
      await steps(mae.id, ['Ensaios'], perfil).expect(403);
    }
    await gestao()
      .patch(`/v1/goals/${mae.id}`, { versao: mae.versao, metaPaiId: MISSING })
      .expect(400);
    expect(await prisma.meta.count({ where: { metaPaiId: { not: null } } })).toBe(0);
  });

  it('instrumento inativo nao recebe etapas', async () => {
    const mae = await goal('Desfile da escola');
    await prisma.instrumento.update({ where: { id: instrumentoId }, data: { ativo: false } });

    const res = await steps(mae.id, ['Ensaios']).expect(409);

    expect((res.body as { code: string }).code).toBe('INSTRUMENT_INACTIVE');
  });
});
