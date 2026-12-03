import { INestApplication } from '@nestjs/common';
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
  SituacaoInscricao,
  TipoInstrumento,
} from '../src/generated/prisma/enums.js';
import { todayInBrasilia } from '../src/goals/goal-deadline.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { DATA_NOTICE } from '../src/public-registrations/notice.js';

const PASSWORD = 'senha longa de quem testa';
const CODIGO = 'codigoPublicoV01';

interface Submitted {
  situacao: string;
}

interface ListBody {
  vagas: number;
  confirmadas: number;
  emEspera: number;
  inscricoes: {
    nome: string;
    situacao: string;
    posicaoEspera: number | null;
    menor: boolean;
    responsavelNome: string | null;
  }[];
}

const pessoa = (n: number) => ({
  nome: `Pessoa ${n}`,
  telefone: `619999900${String(n).padStart(2, '0')}`,
  dataNascimento: '1990-05-20',
  email: `pessoa${n}@exemplo.com`,
  versaoAviso: DATA_NOTICE.versao,
  autorizaComunicados: false,
  autorizaImagem: false,
});

describe('Vagas, lista de espera e inscritos da atividade (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  const ids = {} as Record<Perfil, string>;
  let atividadeId: string;
  let outraAtividadeId: string;
  let projetoId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app, { corsOrigin: '' });
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, sessao, inscricao, participante, configuracao_inscricao, atividade_meta, atividade, modalidade, meta_requisito, meta, projeto, requisito_instrumento, instrumento, usuario, pessoa, setor RESTART IDENTITY CASCADE',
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
      'TRUNCATE TABLE trilha_auditoria, inscricao, participante, configuracao_inscricao, atividade_meta, atividade, modalidade, meta_requisito, meta, projeto, requisito_instrumento, instrumento RESTART IDENTITY CASCADE',
    );
    const instrumento = await prisma.instrumento.create({
      data: {
        tipo: TipoInstrumento.EMENDA,
        orgaoConcedente: 'Secretaria de Cultura e Economia Criativa do DF',
        numeroProcesso: '00150-00001234/2026-11',
        valorGlobal: '150000.00',
        dataCelebracao: new Date('2026-03-10T00:00:00.000Z'),
        vigenciaInicio: new Date('2026-04-01T00:00:00.000Z'),
        vigenciaFim: new Date('2027-03-31T00:00:00.000Z'),
      },
    });
    const projeto = await prisma.projeto.create({
      data: {
        instrumentoId: instrumento.id,
        coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
        codigo: 'P01',
        titulo: 'Cultura Viva no SCS',
        inicio: new Date('2026-05-01T00:00:00.000Z'),
        fim: new Date('2026-12-15T00:00:00.000Z'),
      },
    });
    projetoId = projeto.id;
    const modalidade = await prisma.modalidade.create({ data: { nome: 'Oficina contínua' } });
    const nova = (titulo: string) =>
      prisma.atividade.create({
        data: {
          projetoId,
          modalidadeId: modalidade.id,
          responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
          titulo,
          data: new Date('2026-11-10T00:00:00.000Z'),
          local: 'Setor Comercial Sul',
        },
      });
    atividadeId = (await nova('Oficina de serigrafia')).id;
    outraAtividadeId = (await nova('Oficina de fotografia')).id;
    await prisma.configuracaoInscricao.create({
      data: {
        confirmacaoPelaEquipe: false,
        atividadeId,
        vagas: 2,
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
  const enviar = (n: number) => server().post(`/v1/public/registrations/${CODIGO}`).send(pessoa(n));
  const as = (perfil: Perfil) => ({
    get: (url: string) => server().get(url).set('Authorization', `Bearer ${tokens[perfil]}`),
    patch: (url: string, body: object) =>
      server().patch(url).set('Authorization', `Bearer ${tokens[perfil]}`).send(body),
  });
  const listPath = () => `/v1/activities/${atividadeId}/registrations`;

  /** Inscrição gravada direto no banco, na ordem das chamadas (economiza o limite por IP). */
  async function inscrever(n: number, situacao: SituacaoInscricao, menor = false) {
    const participante = await prisma.participante.create({
      data: {
        nome: `Pessoa ${n}`,
        telefone: `619999900${String(n).padStart(2, '0')}`,
        dataNascimento: new Date(menor ? '2015-01-10T00:00:00.000Z' : '1990-05-20T00:00:00.000Z'),
        email: `pessoa${n}@exemplo.com`,
      },
    });
    await prisma.inscricao.create({
      data: {
        atividadeId,
        participanteId: participante.id,
        situacao,
        chaveDuplicidade: `pessoa${n}@exemplo.com`,
        versaoAviso: DATA_NOTICE.versao,
        avisoApresentadoEm: new Date(),
        autorizaComunicados: false,
        autorizaImagem: false,
        responsavelNome: menor ? 'Responsável Legal' : null,
        responsavelTelefone: menor ? '61988887777' : null,
      },
    });
  }

  it('confirma enquanto ha vaga e, esgotadas, coloca na espera em ordem de chegada (CA-07c.1, CA-07c.2)', async () => {
    const respostas: Submitted[] = [];
    for (const n of [1, 2, 3, 4]) {
      respostas.push((await enviar(n).expect(201)).body as Submitted);
    }

    expect(respostas.map((r) => r.situacao)).toEqual([
      'CONFIRMADA',
      'CONFIRMADA',
      'LISTA_ESPERA',
      'LISTA_ESPERA',
    ]);
    expect(respostas.every((r) => !('posicaoEspera' in r))).toBe(true);
    const lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200)).body as ListBody;
    expect(lista.inscricoes.map((i) => [i.nome, i.situacao, i.posicaoEspera])).toEqual([
      ['Pessoa 1', 'CONFIRMADA', null],
      ['Pessoa 2', 'CONFIRMADA', null],
      ['Pessoa 3', 'LISTA_ESPERA', 1],
      ['Pessoa 4', 'LISTA_ESPERA', 2],
    ]);
    const form = await server().get(`/v1/public/registrations/${CODIGO}`).expect(200);
    expect(form.body).toMatchObject({ aberta: true });
    expect(form.body).not.toHaveProperty('vagasEsgotadas');
    expect(form.body).not.toHaveProperty('listaEspera');
    const trilha = await prisma.trilhaAuditoria.findMany({
      where: { acao: 'REGISTRATION_SUBMITTED' },
      orderBy: { criadoEm: 'asc' },
    });
    expect(trilha.map((linha) => (linha.depois as { situacao: string }).situacao)).toEqual([
      'CONFIRMADA',
      'CONFIRMADA',
      'LISTA_ESPERA',
      'LISTA_ESPERA',
    ]);
  });

  it('na disputa pela ultima vaga, so um envio confirma e os demais entram na espera', async () => {
    await prisma.configuracaoInscricao.update({ where: { atividadeId }, data: { vagas: 1 } });

    const respostas = (await Promise.all([1, 2, 3, 4, 5, 6].map((n) => enviar(n)))).map(
      (res) => res.body as Submitted,
    );

    expect(respostas.filter((r) => r.situacao === 'CONFIRMADA')).toHaveLength(1);
    const lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200)).body as ListBody;
    expect(lista.inscricoes.map((i) => i.posicaoEspera).filter((p) => p !== null)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(
      await prisma.inscricao.count({ where: { situacao: SituacaoInscricao.CONFIRMADA } }),
    ).toBe(1);
  });

  it('com mais vagas, promove a espera na ordem de chegada; com menos, ninguem perde a vaga', async () => {
    await inscrever(1, SituacaoInscricao.CONFIRMADA);
    await inscrever(2, SituacaoInscricao.CONFIRMADA);
    await inscrever(3, SituacaoInscricao.LISTA_ESPERA);
    await inscrever(4, SituacaoInscricao.LISTA_ESPERA);
    const config = `/v1/activities/${atividadeId}/registration`;

    await as(Perfil.NUCLEO_PEDAGOGICO).patch(config, { versao: 1, vagas: 3 }).expect(200);

    let lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200)).body as ListBody;
    expect(lista.inscricoes.map((i) => [i.nome, i.situacao, i.posicaoEspera])).toEqual([
      ['Pessoa 1', 'CONFIRMADA', null],
      ['Pessoa 2', 'CONFIRMADA', null],
      ['Pessoa 3', 'CONFIRMADA', null],
      ['Pessoa 4', 'LISTA_ESPERA', 1],
    ]);
    const promovida = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { acao: 'REGISTRATION_PROMOTED' },
    });
    expect(promovida).toMatchObject({
      usuarioId: ids[Perfil.NUCLEO_PEDAGOGICO],
      antes: { situacao: 'LISTA_ESPERA' },
      depois: { situacao: 'CONFIRMADA' },
    });
    const ordem = await prisma.trilhaAuditoria.findMany({
      where: { acao: { in: ['REGISTRATION_UPDATED', 'REGISTRATION_PROMOTED'] } },
      orderBy: { criadoEm: 'asc' },
      select: { acao: true },
    });
    expect(ordem.map((linha) => linha.acao)).toEqual([
      'REGISTRATION_UPDATED',
      'REGISTRATION_PROMOTED',
    ]);

    await as(Perfil.NUCLEO_PEDAGOGICO).patch(config, { versao: 2, vagas: 1 }).expect(200);

    lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200)).body as ListBody;
    expect(lista).toMatchObject({ vagas: 1, confirmadas: 3, emEspera: 1 });
  });

  it('sem lista de espera, recusa o envio com as vagas esgotadas', async () => {
    await prisma.configuracaoInscricao.update({
      where: { atividadeId },
      data: { vagas: 1, listaEspera: false },
    });

    await enviar(1).expect(201);
    const recusa = await enviar(2).expect(409);

    expect((recusa.body as { code: string }).code).toBe('REGISTRATION_FULL');
    const form = await server().get(`/v1/public/registrations/${CODIGO}`).expect(200);
    expect(form.body).toMatchObject({ aberta: true });
    expect(await prisma.inscricao.count()).toBe(1);
  });

  it('sem promocao automatica, mais vagas nao confirmam a espera; ligar a promocao confirma', async () => {
    await inscrever(1, SituacaoInscricao.CONFIRMADA);
    await inscrever(2, SituacaoInscricao.CONFIRMADA);
    await inscrever(3, SituacaoInscricao.LISTA_ESPERA);
    const config = `/v1/activities/${atividadeId}/registration`;

    const desligada = await as(Perfil.NUCLEO_PEDAGOGICO)
      .patch(config, { versao: 1, promocaoAutomatica: false, vagas: 3 })
      .expect(200);
    expect(desligada.body).toMatchObject({ listaEspera: true, promocaoAutomatica: false });
    let lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200)).body as ListBody;
    expect(lista).toMatchObject({ vagas: 3, confirmadas: 2, emEspera: 1 });

    await as(Perfil.NUCLEO_PEDAGOGICO)
      .patch(config, { versao: 2, promocaoAutomatica: true })
      .expect(200);
    lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200)).body as ListBody;
    expect(lista).toMatchObject({ confirmadas: 3, emEspera: 0 });
    const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { acao: 'REGISTRATION_UPDATED' },
      orderBy: { criadoEm: 'asc' },
    });
    expect(trilha.depois).toEqual({ vagas: 3, promocaoAutomatica: false });
  });

  it('com a promocao desligada, o Nucleo confirma quem escolher da espera numa vaga livre', async () => {
    await prisma.configuracaoInscricao.update({
      where: { atividadeId },
      data: { promocaoAutomatica: false },
    });
    await inscrever(1, SituacaoInscricao.CONFIRMADA);
    await inscrever(2, SituacaoInscricao.LISTA_ESPERA);
    await inscrever(3, SituacaoInscricao.LISTA_ESPERA);
    const idDe = async (n: number) =>
      (
        await prisma.inscricao.findFirstOrThrow({
          where: { participante: { email: `pessoa${n}@exemplo.com` } },
        })
      ).id;
    const confirmar = (perfil: Perfil, id: string) =>
      server()
        .post(`${listPath()}/${id}/confirmation`)
        .set('Authorization', `Bearer ${tokens[perfil]}`);

    const res = await confirmar(Perfil.NUCLEO_PEDAGOGICO, await idDe(3)).expect(200);

    const lista = res.body as ListBody;
    expect(lista.inscricoes.map((i) => [i.nome, i.situacao, i.posicaoEspera])).toEqual([
      ['Pessoa 1', 'CONFIRMADA', null],
      ['Pessoa 3', 'CONFIRMADA', null],
      ['Pessoa 2', 'LISTA_ESPERA', 1],
    ]);
    expect(
      await prisma.trilhaAuditoria.count({
        where: { acao: 'REGISTRATION_CONFIRMED_FROM_WAITLIST', entidadeId: await idDe(3) },
      }),
    ).toBe(1);
    const semVaga = await confirmar(Perfil.NUCLEO_PEDAGOGICO, await idDe(2)).expect(409);
    expect((semVaga.body as { code: string }).code).toBe('NO_VACANCY');
    const confirmada = await confirmar(Perfil.NUCLEO_PEDAGOGICO, await idDe(1)).expect(409);
    expect((confirmada.body as { code: string }).code).toBe('NOT_IN_WAITLIST');
    await confirmar(Perfil.NUCLEO_PEDAGOGICO, '00000000-0000-4000-8000-000000000000').expect(404);
    await confirmar(Perfil.ADMINISTRATIVO_FINANCEIRO, await idDe(2)).expect(403);
  });

  it('a gestao confirma da espera numa vaga livre, com a trilha no seu nome', async () => {
    await prisma.configuracaoInscricao.update({
      where: { atividadeId },
      data: { promocaoAutomatica: false },
    });
    await inscrever(1, SituacaoInscricao.CONFIRMADA);
    await inscrever(2, SituacaoInscricao.LISTA_ESPERA);
    const idDoSegundo = (
      await prisma.inscricao.findFirstOrThrow({
        where: { participante: { email: 'pessoa2@exemplo.com' } },
      })
    ).id;

    const res = await server()
      .post(`${listPath()}/${idDoSegundo}/confirmation`)
      .set('Authorization', `Bearer ${tokens[Perfil.PRESIDENCIA_GESTAO]}`)
      .expect(200);

    expect((res.body as ListBody).inscricoes.map((i) => [i.nome, i.situacao])).toEqual([
      ['Pessoa 1', 'CONFIRMADA'],
      ['Pessoa 2', 'CONFIRMADA'],
    ]);
    const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { acao: 'REGISTRATION_CONFIRMED_FROM_WAITLIST', entidadeId: idDoSegundo },
    });
    expect(trilha.usuarioId).toBe(ids[Perfil.PRESIDENCIA_GESTAO]);
  });

  describe('cancelamento ou desistencia', () => {
    const idDe = async (n: number) =>
      (
        await prisma.inscricao.findFirstOrThrow({
          where: { participante: { email: `pessoa${n}@exemplo.com` } },
        })
      ).id;
    const cancelar = (perfil: Perfil, id: string, body: object) =>
      server()
        .post(`${listPath()}/${id}/cancellation`)
        .set('Authorization', `Bearer ${tokens[perfil]}`)
        .send(body);
    const PEDIDO = { canal: 'WHATSAPP', pedidoEm: todayInBrasilia() };

    beforeEach(async () => {
      await inscrever(1, SituacaoInscricao.CONFIRMADA);
      await inscrever(2, SituacaoInscricao.CONFIRMADA);
      await inscrever(3, SituacaoInscricao.LISTA_ESPERA);
      await inscrever(4, SituacaoInscricao.LISTA_ESPERA);
    });

    it('libera a vaga para a primeira da espera, guarda o pedido e nao conta a cancelada', async () => {
      const res = await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(1), PEDIDO).expect(200);

      const lista = res.body as ListBody & {
        canceladas: number;
        inscricoes: { cancelamento: object | null }[];
      };
      expect(lista).toMatchObject({ vagas: 2, confirmadas: 2, emEspera: 1, canceladas: 1 });
      expect(lista.inscricoes.map((i) => [i.nome, i.situacao, i.posicaoEspera])).toEqual([
        ['Pessoa 2', 'CONFIRMADA', null],
        ['Pessoa 3', 'CONFIRMADA', null],
        ['Pessoa 4', 'LISTA_ESPERA', 1],
        ['Pessoa 1', 'CANCELADA', null],
      ]);
      expect(lista.inscricoes[3]?.cancelamento).toEqual(PEDIDO);
      const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
        where: { acao: 'REGISTRATION_CANCELLED' },
      });
      expect(trilha).toMatchObject({
        usuarioId: ids[Perfil.NUCLEO_PEDAGOGICO],
        antes: { situacao: 'CONFIRMADA' },
        depois: { situacao: 'CANCELADA', ...PEDIDO },
      });
      expect(await prisma.trilhaAuditoria.count({ where: { acao: 'REGISTRATION_PROMOTED' } })).toBe(
        1,
      );
      const atividades = (
        await as(Perfil.ADMINISTRATIVO_FINANCEIRO)
          .get(`/v1/projects/${projetoId}/activities`)
          .expect(200)
      ).body as { id: string; inscricao: object | null }[];
      expect(atividades.find((a) => a.id === atividadeId)?.inscricao).toMatchObject({
        inscritos: 2,
        emEspera: 1,
      });
    });

    it('sem promocao automatica, a vaga fica livre; tirar alguem da espera nao promove', async () => {
      await prisma.configuracaoInscricao.update({
        where: { atividadeId },
        data: { promocaoAutomatica: false },
      });

      await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(1), PEDIDO).expect(200);
      const res = await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(4), PEDIDO).expect(200);

      expect(res.body).toMatchObject({ confirmadas: 1, emEspera: 1, canceladas: 2 });
      expect(await prisma.trilhaAuditoria.count({ where: { acao: 'REGISTRATION_PROMOTED' } })).toBe(
        0,
      );
    });

    it('quem cancelou pode se inscrever de novo, e o cancelamento continua na lista', async () => {
      await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(3), PEDIDO).expect(200);

      const volta = (await enviar(3).expect(201)).body as Submitted;

      expect(volta).toMatchObject({ situacao: 'LISTA_ESPERA' });
      const lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200))
        .body as ListBody & { canceladas: number };
      expect(lista).toMatchObject({ confirmadas: 2, emEspera: 2, canceladas: 1 });
      expect(
        lista.inscricoes
          .filter((i) => i.nome === 'Pessoa 3')
          .map((i) => [i.situacao, i.posicaoEspera]),
      ).toEqual([
        ['LISTA_ESPERA', 2],
        ['CANCELADA', null],
      ]);
      await enviar(3).expect(409);
    });

    it('sem promocao automatica, a vaga liberada fica para a espera, e nao para quem chega pelo link', async () => {
      await prisma.configuracaoInscricao.update({
        where: { atividadeId },
        data: { promocaoAutomatica: false },
      });
      await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(1), PEDIDO).expect(200);

      const nova = (await enviar(5).expect(201)).body as Submitted;
      expect(nova).toMatchObject({ situacao: 'LISTA_ESPERA' });
      const lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200))
        .body as ListBody;
      expect(lista.inscricoes.find((i) => i.nome === 'Pessoa 5')?.posicaoEspera).toBe(3);

      const escolhida = await server()
        .post(`${listPath()}/${await idDe(4)}/confirmation`)
        .set('Authorization', `Bearer ${tokens[Perfil.NUCLEO_PEDAGOGICO]}`)
        .expect(200);
      expect(escolhida.body).toMatchObject({ confirmadas: 2, emEspera: 2 });
    });

    it('recusa data do pedido anterior a inscricao', async () => {
      const antes = await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(1), {
        ...PEDIDO,
        pedidoEm: '2020-01-01',
      }).expect(400);

      expect((antes.body as { code: string }).code).toBe('INVALID_REQUEST_DATE');
      expect(await prisma.inscricao.count({ where: { situacao: 'CANCELADA' } })).toBe(0);
    });

    it('recusa cancelamento repetido, data futura, canal fora da lista, inexistente e outro perfil', async () => {
      await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(1), PEDIDO).expect(200);

      const repetido = await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(1), PEDIDO).expect(409);
      expect((repetido.body as { code: string }).code).toBe('ALREADY_CANCELLED');
      const futura = await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(2), {
        ...PEDIDO,
        pedidoEm: '2999-01-01',
      }).expect(400);
      expect((futura.body as { code: string }).code).toBe('INVALID_REQUEST_DATE');
      await cancelar(Perfil.NUCLEO_PEDAGOGICO, await idDe(2), { ...PEDIDO, canal: 'CARTA' }).expect(
        400,
      );
      await cancelar(
        Perfil.NUCLEO_PEDAGOGICO,
        '00000000-0000-4000-8000-000000000000',
        PEDIDO,
      ).expect(404);
      await cancelar(Perfil.ADMINISTRATIVO_FINANCEIRO, await idDe(2), PEDIDO).expect(403);
      expect(await prisma.inscricao.count({ where: { situacao: 'CANCELADA' } })).toBe(1);
    });

    it('a gestao cancela a inscricao, com a trilha no seu nome', async () => {
      await cancelar(Perfil.PRESIDENCIA_GESTAO, await idDe(1), PEDIDO).expect(200);

      const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
        where: { acao: 'REGISTRATION_CANCELLED', entidadeId: await idDe(1) },
      });
      expect(trilha.usuarioId).toBe(ids[Perfil.PRESIDENCIA_GESTAO]);
      expect(
        (await prisma.inscricao.findUniqueOrThrow({ where: { id: await idDe(1) } })).situacao,
      ).toBe('CANCELADA');
    });
  });

  it('lista os inscritos ao Nucleo e a gestao, com busca, menor e responsavel; os demais veem so os totais', async () => {
    await inscrever(1, SituacaoInscricao.CONFIRMADA);
    await inscrever(2, SituacaoInscricao.CONFIRMADA, true);
    await inscrever(3, SituacaoInscricao.LISTA_ESPERA);

    const lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200)).body as ListBody;
    expect(lista).toMatchObject({ vagas: 2, confirmadas: 2, emEspera: 1 });
    expect(lista.inscricoes[1]).toMatchObject({
      nome: 'Pessoa 2',
      menor: true,
      responsavelNome: 'Responsável Legal',
    });
    const busca = (
      await as(Perfil.NUCLEO_PEDAGOGICO).get(`${listPath()}?busca=pessoa%203`).expect(200)
    ).body as ListBody;
    expect(busca.inscricoes.map((i) => i.nome)).toEqual(['Pessoa 3']);
    expect(busca.emEspera).toBe(1);
    await prisma.participante.updateMany({
      where: { nome: 'Pessoa 1' },
      data: { nomePreferencia: 'Jojo' },
    });
    const preferencia = (
      await as(Perfil.NUCLEO_PEDAGOGICO).get(`${listPath()}?busca=jojo`).expect(200)
    ).body as ListBody;
    expect(preferencia.inscricoes.map((i) => i.nome)).toEqual(['Pessoa 1']);
    const participantes = (await as(Perfil.NUCLEO_PEDAGOGICO).get('/v1/participants').expect(200))
      .body as { nome: string; inscricoes: number }[];
    expect(participantes.map((p) => [p.nome, p.inscricoes])).toEqual([
      ['Pessoa 1', 1],
      ['Pessoa 2', 1],
      ['Pessoa 3', 0],
    ]);

    const daGestao = (await as(Perfil.PRESIDENCIA_GESTAO).get(listPath()).expect(200))
      .body as ListBody;
    expect(daGestao.inscricoes.map((i) => i.nome)).toEqual(lista.inscricoes.map((i) => i.nome));
    for (const perfil of [
      Perfil.ADMINISTRATIVO_FINANCEIRO,
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
      Perfil.CAPTACAO,
    ]) {
      await as(perfil).get(listPath()).expect(403);
    }
    const atividades = (
      await as(Perfil.ADMINISTRATIVO_FINANCEIRO)
        .get(`/v1/projects/${projetoId}/activities`)
        .expect(200)
    ).body as { id: string; inscricao: object | null }[];
    expect(atividades.find((a) => a.id === atividadeId)?.inscricao).toEqual({
      aberta: true,
      vagas: 2,
      inscritos: 2,
      emEspera: 1,
    });
  });

  it('responde 404 para atividade sem inscricao aberta ou inexistente', async () => {
    const semInscricao = await as(Perfil.NUCLEO_PEDAGOGICO)
      .get(`/v1/activities/${outraAtividadeId}/registrations`)
      .expect(404);
    expect((semInscricao.body as { code: string }).code).toBe('REGISTRATION_NOT_OPENED');
    const id = '00000000-0000-4000-8000-000000000000';
    for (const acao of ['cancellation', 'confirmation']) {
      const res = await server()
        .post(`/v1/activities/${outraAtividadeId}/registrations/${id}/${acao}`)
        .set('Authorization', `Bearer ${tokens[Perfil.NUCLEO_PEDAGOGICO]}`)
        .send({ canal: 'WHATSAPP', pedidoEm: todayInBrasilia() })
        .expect(404);
      expect((res.body as { code: string }).code).toBe('REGISTRATION_NOT_OPENED');
    }
    await as(Perfil.NUCLEO_PEDAGOGICO)
      .get('/v1/activities/00000000-0000-4000-8000-000000000000/registrations')
      .expect(404);
  });

  describe('vaga confirmada pela equipe', () => {
    const idDe = async (n: number) =>
      (
        await prisma.inscricao.findFirstOrThrow({
          where: { participante: { email: `pessoa${n}@exemplo.com` } },
        })
      ).id;
    const acao = (metodo: 'post' | 'put' | 'delete', perfil: Perfil, id: string, rota: string) =>
      server()
        [metodo](`${listPath()}/${id}/${rota}`)
        .set('Authorization', `Bearer ${tokens[perfil]}`);

    beforeEach(async () => {
      await prisma.configuracaoInscricao.update({
        where: { atividadeId },
        data: { confirmacaoPelaEquipe: true, listaEspera: false },
      });
    });

    it('toda inscricao aguarda, mesmo com vaga livre e acima das vagas', async () => {
      const comVagaLivre = (await enviar(1).expect(201)).body as Submitted;
      await inscrever(2, SituacaoInscricao.CONFIRMADA);
      await inscrever(3, SituacaoInscricao.CONFIRMADA);
      const semVaga = (await enviar(4).expect(201)).body as Submitted;

      expect([comVagaLivre.situacao, semVaga.situacao]).toEqual(['LISTA_ESPERA', 'LISTA_ESPERA']);
      const lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200)).body as object;
      expect(lista).toMatchObject({ confirmacaoPelaEquipe: true, confirmadas: 2, emEspera: 2 });
    });

    it('a equipe confirma ate o numero de vagas e desfaz, voltando a ordem de chegada', async () => {
      for (const n of [1, 2, 3]) await inscrever(n, SituacaoInscricao.LISTA_ESPERA);

      await acao('post', Perfil.NUCLEO_PEDAGOGICO, await idDe(3), 'confirmation').expect(200);
      await acao('post', Perfil.NUCLEO_PEDAGOGICO, await idDe(1), 'confirmation').expect(200);
      const semVaga = await acao(
        'post',
        Perfil.NUCLEO_PEDAGOGICO,
        await idDe(2),
        'confirmation',
      ).expect(409);
      expect((semVaga.body as { code: string }).code).toBe('NO_VACANCY');

      const desfeita = await acao(
        'delete',
        Perfil.NUCLEO_PEDAGOGICO,
        await idDe(1),
        'confirmation',
      ).expect(200);
      const lista = desfeita.body as ListBody;
      expect(lista.inscricoes.map((i) => [i.nome, i.situacao, i.posicaoEspera])).toEqual([
        ['Pessoa 3', 'CONFIRMADA', null],
        ['Pessoa 1', 'LISTA_ESPERA', 1],
        ['Pessoa 2', 'LISTA_ESPERA', 2],
      ]);
      expect(lista).toMatchObject({ confirmadas: 1, emEspera: 2 });
      const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
        where: { acao: 'REGISTRATION_UNCONFIRMED', entidadeId: await idDe(1) },
      });
      expect(trilha).toMatchObject({
        usuarioId: ids[Perfil.NUCLEO_PEDAGOGICO],
        antes: { situacao: 'CONFIRMADA' },
        depois: { situacao: 'LISTA_ESPERA' },
      });

      const repetida = await acao(
        'delete',
        Perfil.NUCLEO_PEDAGOGICO,
        await idDe(1),
        'confirmation',
      ).expect(409);
      expect((repetida.body as { code: string }).code).toBe('NOT_CONFIRMED');
      await acao('delete', Perfil.ADMINISTRATIVO_FINANCEIRO, await idDe(3), 'confirmation').expect(
        403,
      );
    });

    it('a gestao desfaz a confirmacao, com a trilha no seu nome', async () => {
      await inscrever(1, SituacaoInscricao.LISTA_ESPERA);
      const id = await idDe(1);
      await acao('post', Perfil.NUCLEO_PEDAGOGICO, id, 'confirmation').expect(200);

      await acao('delete', Perfil.PRESIDENCIA_GESTAO, id, 'confirmation').expect(200);

      const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
        where: { acao: 'REGISTRATION_UNCONFIRMED', entidadeId: id },
      });
      expect(trilha.usuarioId).toBe(ids[Perfil.PRESIDENCIA_GESTAO]);
      expect((await prisma.inscricao.findUniqueOrThrow({ where: { id } })).situacao).toBe(
        'LISTA_ESPERA',
      );
    });

    it('a vaga liberada nao anda a espera sozinha, e menos vagas nao tiram a confirmada', async () => {
      await inscrever(1, SituacaoInscricao.CONFIRMADA);
      await inscrever(2, SituacaoInscricao.CONFIRMADA);
      await inscrever(3, SituacaoInscricao.LISTA_ESPERA);

      await acao('post', Perfil.NUCLEO_PEDAGOGICO, await idDe(1), 'cancellation')
        .send({ canal: 'WHATSAPP', pedidoEm: todayInBrasilia() })
        .expect(200);
      const { versao } = await prisma.configuracaoInscricao.findUniqueOrThrow({
        where: { atividadeId },
      });
      await as(Perfil.NUCLEO_PEDAGOGICO)
        .patch(`/v1/activities/${atividadeId}/registration`, { versao, vagas: 5 })
        .expect(200);
      expect(await prisma.inscricao.count({ where: { atividadeId, situacao: 'CONFIRMADA' } })).toBe(
        1,
      );

      await as(Perfil.NUCLEO_PEDAGOGICO)
        .patch(`/v1/activities/${atividadeId}/registration`, { versao: versao + 1, vagas: 1 })
        .expect(200);
      const lista = (await as(Perfil.NUCLEO_PEDAGOGICO).get(listPath()).expect(200)).body as object;
      expect(lista).toMatchObject({ vagas: 1, confirmadas: 1, emEspera: 1 });
      expect(await prisma.trilhaAuditoria.count({ where: { acao: 'REGISTRATION_PROMOTED' } })).toBe(
        0,
      );
    });

    it('desfazer recusa quando a inscricao nao e confirmada pela equipe', async () => {
      await prisma.configuracaoInscricao.update({
        where: { atividadeId },
        data: { confirmacaoPelaEquipe: false },
      });
      await inscrever(1, SituacaoInscricao.CONFIRMADA);
      const res = await acao(
        'delete',
        Perfil.NUCLEO_PEDAGOGICO,
        await idDe(1),
        'confirmation',
      ).expect(409);
      expect((res.body as { code: string }).code).toBe('TEAM_CONFIRMATION_OFF');
    });

    it('marca e limpa o contato feito, com trilha', async () => {
      await inscrever(1, SituacaoInscricao.LISTA_ESPERA);
      const id = await idDe(1);

      const marcado = await acao('put', Perfil.NUCLEO_PEDAGOGICO, id, 'contact').expect(200);
      const [comContato] = (marcado.body as { inscricoes: { contatoEm: string | null }[] })
        .inscricoes;
      expect(comContato.contatoEm).not.toBeNull();
      expect(Math.abs(Date.parse(comContato.contatoEm ?? '') - Date.now())).toBeLessThan(60_000);

      const limpo = await acao('delete', Perfil.NUCLEO_PEDAGOGICO, id, 'contact').expect(200);
      const [semContato] = (limpo.body as { inscricoes: { contatoEm: string | null }[] })
        .inscricoes;
      expect(semContato.contatoEm).toBeNull();
      const acoes = await prisma.trilhaAuditoria.findMany({
        where: { entidadeId: id },
        orderBy: { criadoEm: 'asc' },
        select: { acao: true },
      });
      expect(acoes.map((a) => a.acao)).toEqual([
        'REGISTRATION_CONTACTED',
        'REGISTRATION_CONTACT_CLEARED',
      ]);
      await acao('put', Perfil.ADMINISTRATIVO_FINANCEIRO, id, 'contact').expect(403);
      await acao(
        'put',
        Perfil.NUCLEO_PEDAGOGICO,
        '00000000-0000-4000-8000-000000000000',
        'contact',
      ).expect(404);
    });

    it('a gestao marca e limpa o contato, com a trilha no seu nome', async () => {
      await inscrever(1, SituacaoInscricao.LISTA_ESPERA);
      const id = await idDe(1);

      await acao('put', Perfil.PRESIDENCIA_GESTAO, id, 'contact').expect(200);
      expect(
        (await prisma.inscricao.findUniqueOrThrow({ where: { id } })).contatoEm,
      ).not.toBeNull();
      await acao('delete', Perfil.PRESIDENCIA_GESTAO, id, 'contact').expect(200);
      expect((await prisma.inscricao.findUniqueOrThrow({ where: { id } })).contatoEm).toBeNull();

      const trilhas = await prisma.trilhaAuditoria.findMany({ where: { entidadeId: id } });
      expect(trilhas.map((t) => [t.acao, t.usuarioId]).sort()).toEqual([
        ['REGISTRATION_CONTACTED', ids[Perfil.PRESIDENCIA_GESTAO]],
        ['REGISTRATION_CONTACT_CLEARED', ids[Perfil.PRESIDENCIA_GESTAO]],
      ]);
    });
  });
});
