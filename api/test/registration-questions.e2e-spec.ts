import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import {
  CampoDuplicidade,
  CampoInscricao,
  Perfil,
  TipoInstrumento,
} from '../src/generated/prisma/enums.js';
import { addDays, todayInBrasilia } from '../src/goals/goal-deadline.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { DATA_NOTICE } from '../src/public-registrations/notice.js';

const PASSWORD = 'senha longa de quem testa';
const CODIGO = 'codigoPerguntas1';
const MISSING = '00000000-0000-4000-8000-000000000000';

interface QuestionBody {
  id: string;
  versao: number;
  ordem: number;
  tipo: string;
  texto: string;
  finalidade: string;
  obrigatoria: boolean;
  opcoes: string[];
  ativa: boolean;
  congelada: boolean;
}

const pessoa = (n: number, respostas?: Record<string, unknown>) => ({
  nome: `Pessoa ${n}`,
  telefone: `619999900${String(n).padStart(2, '0')}`,
  dataNascimento: '1990-05-20',
  email: `pessoa${n}@exemplo.com`,
  versaoAviso: DATA_NOTICE.versao,
  autorizaComunicados: false,
  autorizaImagem: false,
  ...(respostas ? { respostas } : {}),
});

const INSTRUMENTO_PERGUNTA = {
  tipo: 'ESCOLHA_UNICA',
  texto: 'Qual instrumento você quer tocar?',
  finalidade: 'Para montar as turmas por instrumento.',
  obrigatoria: true,
  opcoes: ['Surdo', 'Caixa', 'Tamborim'],
};

describe('Perguntas próprias da inscrição (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  const ids = {} as Record<Perfil, string>;
  let atividadeId: string;
  let semInscricaoId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app, { corsOrigin: '' });
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, sessao, instrumento, participante, usuario, pessoa, setor RESTART IDENTITY CASCADE',
    );
    const senhaHash = await app.get(PasswordService).hash(PASSWORD);
    for (const perfil of Object.values(Perfil)) {
      const emailLogin = `${perfil.toLowerCase()}@instituto.test`;
      const dono = await prisma.pessoa.create({ data: { nome: perfil } });
      ids[perfil] = (
        await prisma.usuario.create({
          data: { pessoaId: dono.id, emailLogin, senhaHash, perfil, deveTrocarSenha: false },
        })
      ).id;
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: emailLogin, senha: PASSWORD })
        .expect(200);
      tokens[perfil] = (res.body as { accessToken: string }).accessToken;
    }
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, instrumento, participante, modalidade RESTART IDENTITY CASCADE',
    );
    const instrumento = await prisma.instrumento.create({
      data: {
        tipo: TipoInstrumento.EMENDA,
        orgaoConcedente: 'Secretaria de Cultura e Economia Criativa do DF',
        numeroProcesso: '00150-00001234/2026-11',
        valorGlobal: '150000.00',
        dataCelebracao: new Date('2026-03-10T00:00:00.000Z'),
        vigenciaInicio: new Date('2026-04-01T00:00:00.000Z'),
        vigenciaFim: new Date('2028-03-31T00:00:00.000Z'),
      },
    });
    const projeto = await prisma.projeto.create({
      data: {
        instrumentoId: instrumento.id,
        coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
        codigo: 'P01',
        titulo: 'Escola Carnavalesca',
        inicio: new Date('2026-05-01T00:00:00.000Z'),
        fim: new Date('2028-03-01T00:00:00.000Z'),
      },
    });
    const modalidade = await prisma.modalidade.create({ data: { nome: 'Oficina contínua' } });
    const nova = (titulo: string) =>
      prisma.atividade.create({
        data: {
          projetoId: projeto.id,
          modalidadeId: modalidade.id,
          responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
          titulo,
          data: new Date(`${addDays(todayInBrasilia(), 20)}T00:00:00.000Z`),
          local: 'Setor Comercial Sul',
        },
      });
    atividadeId = (await nova('Oficina de bateria')).id;
    semInscricaoId = (await nova('Ensaio aberto')).id;
    await prisma.configuracaoInscricao.create({
      data: {
        atividadeId,
        vagas: 10,
        camposAdicionais: [CampoInscricao.EMAIL],
        campoDuplicidade: CampoDuplicidade.EMAIL,
        codigoPublico: CODIGO,
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => request(app.getHttpServer());
  const as = (perfil: Perfil = Perfil.NUCLEO_PEDAGOGICO) => ({
    get: (url: string) => server().get(url).set('Authorization', `Bearer ${tokens[perfil]}`),
    post: (url: string, body: object = {}) =>
      server().post(url).set('Authorization', `Bearer ${tokens[perfil]}`).send(body),
    patch: (url: string, body: object) =>
      server().patch(url).set('Authorization', `Bearer ${tokens[perfil]}`).send(body),
    put: (url: string, body: object) =>
      server().put(url).set('Authorization', `Bearer ${tokens[perfil]}`).send(body),
    delete: (url: string) => server().delete(url).set('Authorization', `Bearer ${tokens[perfil]}`),
  });
  const base = () => `/v1/activities/${atividadeId}/registration/questions`;
  const criar = async (body: object = INSTRUMENTO_PERGUNTA, perfil?: Perfil) =>
    (await as(perfil).post(base(), body).expect(201)).body as QuestionBody;

  it('cria, lista, edita e reordena as perguntas, com a trilha só do que mudou', async () => {
    const primeira = await criar();
    expect(primeira).toMatchObject({
      ordem: 1,
      versao: 1,
      ativa: true,
      congelada: false,
      opcoes: ['Surdo', 'Caixa', 'Tamborim'],
    });
    const segunda = await criar(
      {
        tipo: 'SIM_NAO',
        texto: 'Já tocou em escola de samba?',
        finalidade: 'Para separar iniciantes de quem já toca.',
      },
      Perfil.PRESIDENCIA_GESTAO,
    );
    expect(segunda).toMatchObject({ ordem: 2, obrigatoria: false, opcoes: [] });

    const editada = (
      await as()
        .patch(`${base()}/${segunda.id}`, { versao: 1, obrigatoria: true, texto: segunda.texto })
        .expect(200)
    ).body as QuestionBody;
    expect(editada).toMatchObject({ versao: 2, obrigatoria: true });
    const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { acao: 'REGISTRATION_QUESTION_UPDATED', entidadeId: segunda.id },
    });
    expect(trilha.antes).toEqual({ obrigatoria: false });
    expect(trilha.depois).toEqual({ obrigatoria: true });

    await as().patch(`${base()}/${segunda.id}`, { versao: 1, ativa: false }).expect(409);

    const ordem = (
      await as()
        .put(`${base()}/order`, { ids: [segunda.id, primeira.id] })
        .expect(200)
    ).body as QuestionBody[];
    expect(ordem.map(({ id, ordem: n }) => [id, n])).toEqual([
      [segunda.id, 1],
      [primeira.id, 2],
    ]);
    const incompleta = await as()
      .put(`${base()}/order`, { ids: [segunda.id] })
      .expect(400);
    expect((incompleta.body as { code: string }).code).toBe('INVALID_ORDER');
    const desconhecida = await as()
      .put(`${base()}/order`, { ids: [segunda.id, randomUUID()] })
      .expect(400);
    expect((desconhecida.body as { code: string }).code).toBe('INVALID_ORDER');
    const aposRecusa = (await as().get(base()).expect(200)).body as QuestionBody[];
    expect(aposRecusa.map(({ id }) => id)).toEqual([segunda.id, primeira.id]);

    for (const perfil of [Perfil.PRESIDENCIA_GESTAO, Perfil.ADMINISTRATIVO_FINANCEIRO]) {
      const lista = (await as(perfil).get(base()).expect(200)).body as QuestionBody[];
      expect(lista.map(({ id }) => id)).toEqual([segunda.id, primeira.id]);
    }
  });

  it('exige finalidade e opções válidas, e limita a 10 perguntas ativas', async () => {
    await as()
      .post(base(), { ...INSTRUMENTO_PERGUNTA, finalidade: undefined })
      .expect(400);
    await as()
      .post(base(), { ...INSTRUMENTO_PERGUNTA, finalidade: '  ' })
      .expect(400);
    const poucas = await as()
      .post(base(), { ...INSTRUMENTO_PERGUNTA, opcoes: ['Surdo'] })
      .expect(400);
    expect((poucas.body as { code: string }).code).toBe('INVALID_OPTIONS');
    const sobrando = await as()
      .post(base(), { ...INSTRUMENTO_PERGUNTA, tipo: 'TEXTO_CURTO' })
      .expect(400);
    expect((sobrando.body as { code: string }).code).toBe('INVALID_OPTIONS');
    await as()
      .post(base(), { ...INSTRUMENTO_PERGUNTA, tipo: 'NUMERO' })
      .expect(400);

    const criadas: QuestionBody[] = [];
    for (let i = 0; i < 10; i += 1) criadas.push(await criar());
    const limite = await as().post(base(), INSTRUMENTO_PERGUNTA).expect(409);
    expect((limite.body as { code: string }).code).toBe('QUESTION_LIMIT');

    await as().patch(`${base()}/${criadas[0].id}`, { versao: 1, ativa: false }).expect(200);
    const nova = await criar();
    const reativar = await as()
      .patch(`${base()}/${criadas[0].id}`, { versao: 2, ativa: true })
      .expect(409);
    expect((reativar.body as { code: string }).code).toBe('QUESTION_LIMIT');
    expect(nova.ordem).toBe(11);
  });

  it('mostra as ativas no formulário, valida as respostas e congela a pergunta respondida', async () => {
    const instrumento = await criar();
    const livre = await criar({
      tipo: 'TEXTO_LONGO',
      texto: 'Conte por que quer participar',
      finalidade: 'Para conhecer o interesse da turma.',
    });
    const desligada = await criar({
      tipo: 'DATA',
      texto: 'Quando pode começar?',
      finalidade: 'Para organizar o calendário.',
    });
    await as().patch(`${base()}/${desligada.id}`, { versao: 1, ativa: false }).expect(200);

    const form = await server().get(`/v1/public/registrations/${CODIGO}`).expect(200);
    expect((form.body as { perguntas: { id: string; finalidade: string }[] }).perguntas).toEqual([
      {
        id: instrumento.id,
        tipo: 'ESCOLHA_UNICA',
        texto: INSTRUMENTO_PERGUNTA.texto,
        finalidade: INSTRUMENTO_PERGUNTA.finalidade,
        obrigatoria: true,
        opcoes: ['Surdo', 'Caixa', 'Tamborim'],
      },
      {
        id: livre.id,
        tipo: 'TEXTO_LONGO',
        texto: 'Conte por que quer participar',
        finalidade: 'Para conhecer o interesse da turma.',
        obrigatoria: false,
        opcoes: [],
      },
    ]);

    const enviar = (n: number, respostas?: Record<string, unknown>) =>
      server().post(`/v1/public/registrations/${CODIGO}`).send(pessoa(n, respostas));
    const faltando = await enviar(1).expect(400);
    expect(faltando.body).toMatchObject({
      code: 'MISSING_ANSWERS',
      details: { perguntas: [instrumento.id] },
    });
    const invalida = await enviar(1, { [instrumento.id]: 'Agogô' }).expect(400);
    expect(invalida.body).toMatchObject({
      code: 'INVALID_ANSWER',
      details: { perguntaId: instrumento.id },
    });
    const naoPedida = await enviar(1, {
      [instrumento.id]: 'Surdo',
      [desligada.id]: '2026-12-01',
    }).expect(400);
    expect(naoPedida.body).toMatchObject({
      code: 'QUESTION_NOT_ASKED',
      details: { perguntas: [desligada.id] },
    });
    await enviar(1, ['Surdo'] as unknown as Record<string, unknown>).expect(400);
    expect(await prisma.inscricao.count()).toBe(0);

    await enviar(1, { [instrumento.id]: 'Caixa' }).expect(201);

    const lista = await as().get(`/v1/activities/${atividadeId}/registrations`).expect(200);
    expect(
      (lista.body as { inscricoes: { respostas: unknown[] }[] }).inscricoes[0].respostas,
    ).toEqual([
      {
        perguntaId: instrumento.id,
        texto: INSTRUMENTO_PERGUNTA.texto,
        tipo: 'ESCOLHA_UNICA',
        valor: 'Caixa',
      },
    ]);

    const perguntas = (await as().get(base()).expect(200)).body as QuestionBody[];
    expect(perguntas.map(({ id, congelada }) => [id, congelada])).toEqual([
      [instrumento.id, true],
      [livre.id, false],
      [desligada.id, false],
    ]);

    const congelada = await as()
      .patch(`${base()}/${instrumento.id}`, { versao: 1, texto: 'Outra pergunta' })
      .expect(409);
    expect((congelada.body as { code: string }).code).toBe('QUESTION_FROZEN');
    const excluir = await as().delete(`${base()}/${instrumento.id}`).expect(409);
    expect((excluir.body as { code: string }).code).toBe('QUESTION_FROZEN');
    await as().patch(`${base()}/${instrumento.id}`, { versao: 1, ativa: false }).expect(200);

    await as().delete(`${base()}/${livre.id}`).expect(204);
    const restantes = (await as().get(base()).expect(200)).body as QuestionBody[];
    expect(restantes.map(({ id, ordem }) => [id, ordem])).toEqual([
      [instrumento.id, 1],
      [desligada.id, 2],
    ]);

    const depois = await as().get(`/v1/activities/${atividadeId}/registrations`).expect(200);
    expect(
      (depois.body as { inscricoes: { respostas: { valor: unknown }[] }[] }).inscricoes[0]
        .respostas[0].valor,
    ).toBe('Caixa');
  });

  it('a inscrição presencial segue as mesmas perguntas', async () => {
    const instrumento = await criar();
    const assistida = (respostas?: Record<string, unknown>) =>
      as().post(`/v1/activities/${atividadeId}/registration/assisted`, pessoa(7, respostas));

    const faltando = await assistida().expect(400);
    expect((faltando.body as { code: string }).code).toBe('MISSING_ANSWERS');
    await assistida({ [instrumento.id]: 'Tamborim' }).expect(201);
    const inscricao = await prisma.inscricao.findFirstOrThrow();
    expect(inscricao.respostas).toEqual({ [instrumento.id]: 'Tamborim' });
  });

  it('restringe os perfis, a atividade e o instrumento inativo', async () => {
    const pergunta = await criar();
    for (const perfil of [
      Perfil.ADMINISTRATIVO_FINANCEIRO,
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
      Perfil.CAPTACAO,
    ]) {
      await as(perfil).post(base(), INSTRUMENTO_PERGUNTA).expect(403);
      await as(perfil).patch(`${base()}/${pergunta.id}`, { versao: 1, ativa: false }).expect(403);
      await as(perfil).delete(`${base()}/${pergunta.id}`).expect(403);
      await as(perfil)
        .put(`${base()}/order`, { ids: [pergunta.id] })
        .expect(403);
    }
    for (const perfil of [
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
      Perfil.CAPTACAO,
    ]) {
      await as(perfil).get(base()).expect(403);
    }

    const semInscricao = await as()
      .post(`/v1/activities/${semInscricaoId}/registration/questions`, INSTRUMENTO_PERGUNTA)
      .expect(404);
    expect((semInscricao.body as { code: string }).code).toBe('REGISTRATION_NOT_OPENED');
    await as().get(`/v1/activities/${MISSING}/registration/questions`).expect(404);
    await as().patch(`${base()}/${MISSING}`, { versao: 1, ativa: false }).expect(404);

    await prisma.instrumento.updateMany({ data: { ativo: false } });
    const inativo = await as().post(base(), INSTRUMENTO_PERGUNTA).expect(409);
    expect((inativo.body as { code: string }).code).toBe('INSTRUMENT_INACTIVE');
  });
});
