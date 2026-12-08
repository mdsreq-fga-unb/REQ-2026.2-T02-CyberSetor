import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { Perfil, SituacaoInscricao, TipoInstrumento } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const PASSWORD = 'senha longa de quem testa';

interface History {
  participanteId: string;
  contatoAutorizado: boolean;
  cargaHorariaMinutos: number;
  atividades: { titulo: string; data: string; cargaHorariaMinutos: number | null }[];
  projetos: {
    codigo: string;
    primeiraData: string;
    ultimaData: string;
    atividades: number;
    cargaHorariaMinutos: number;
  }[];
  modalidades: { nome: string; atividades: number; cargaHorariaMinutos: number }[];
}

describe('Histórico e carga horária da pessoa na ficha (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  let registrarId: string;
  let ana: string;
  let bruno: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app, { corsOrigin: '' });
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, sessao, presenca, inscricao, participante, configuracao_inscricao, atividade_meta, atividade, modalidade, meta_requisito, meta, projeto, requisito_instrumento, instrumento, usuario, pessoa, setor RESTART IDENTITY CASCADE',
    );
    const senhaHash = await app.get(PasswordService).hash(PASSWORD);
    for (const perfil of Object.values(Perfil)) {
      const pessoa = await prisma.pessoa.create({ data: { nome: perfil } });
      const emailLogin = `${perfil.toLowerCase()}@instituto.test`;
      const usuario = await prisma.usuario.create({
        data: { pessoaId: pessoa.id, emailLogin, senhaHash, perfil, deveTrocarSenha: false },
      });
      if (perfil === Perfil.NUCLEO_PEDAGOGICO) registrarId = usuario.id;
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: emailLogin, senha: PASSWORD })
        .expect(200);
      tokens[perfil] = (res.body as { accessToken: string }).accessToken;
    }
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, presenca, inscricao, participante, configuracao_inscricao, atividade_meta, atividade, modalidade, meta_requisito, meta, projeto, requisito_instrumento, instrumento RESTART IDENTITY CASCADE',
    );
    const instrumento = await prisma.instrumento.create({
      data: {
        tipo: TipoInstrumento.PARCERIA,
        orgaoConcedente: 'Secretaria de Cultura',
        numeroProcesso: 'P-1',
        valorGlobal: '100000.00',
        dataCelebracao: new Date('2026-03-10T00:00:00.000Z'),
        vigenciaInicio: new Date('2026-04-01T00:00:00.000Z'),
        vigenciaFim: new Date('2027-03-31T00:00:00.000Z'),
      },
    });
    const projeto = (codigo: string, titulo: string) =>
      prisma.projeto.create({
        data: {
          instrumentoId: instrumento.id,
          coordenadorId: registrarId,
          codigo,
          titulo,
          inicio: new Date('2026-05-01T00:00:00.000Z'),
          fim: new Date('2026-12-15T00:00:00.000Z'),
        },
      });
    const cultura = await projeto('P01', 'Cultura Viva');
    const ruas = await projeto('P02', 'Dança na Rua');
    const oficina = await prisma.modalidade.create({ data: { nome: 'Oficina' } });
    const apresentacao = await prisma.modalidade.create({ data: { nome: 'Apresentação' } });
    const atividade = (
      projetoId: string,
      modalidadeId: string,
      titulo: string,
      data: string,
      cargaHorariaMinutos: number | null,
    ) =>
      prisma.atividade.create({
        data: {
          projetoId,
          modalidadeId,
          responsavelId: registrarId,
          titulo,
          data: new Date(`${data}T00:00:00.000Z`),
          cargaHorariaMinutos,
          local: 'Sede',
        },
      });
    const serigrafia = await atividade(cultura.id, oficina.id, 'Serigrafia', '2026-10-01', 120);
    const mostra = await atividade(cultura.id, apresentacao.id, 'Mostra', '2026-11-05', 90);
    const passos = await atividade(ruas.id, oficina.id, 'Passos', '2026-09-10', 150);
    const ensaio = await atividade(ruas.id, oficina.id, 'Ensaio', '2026-09-20', 60);

    const participante = (nome: string) =>
      prisma.participante.create({
        data: { nome, telefone: '61999998888', dataNascimento: new Date('1990-05-20') },
      });
    const inscreve = async (
      participanteId: string,
      atividadeId: string,
      presente: boolean | null,
      extra: { autorizaComunicados?: boolean; situacao?: SituacaoInscricao } = {},
    ) => {
      const inscricao = await prisma.inscricao.create({
        data: {
          atividadeId,
          participanteId,
          chaveDuplicidade: `${participanteId}-${atividadeId}`,
          versaoAviso: 'v1',
          avisoApresentadoEm: new Date(),
          autorizaComunicados: extra.autorizaComunicados ?? true,
          autorizaImagem: false,
          situacao: extra.situacao ?? SituacaoInscricao.CONFIRMADA,
        },
      });
      if (presente !== null) {
        await prisma.presenca.create({
          data: {
            id: randomUUID(),
            atividadeId,
            inscricaoId: inscricao.id,
            presente,
            marcadoEm: new Date(),
            registradoPorId: registrarId,
          },
        });
      }
      return inscricao.id;
    };

    ana = (await participante('Ana Souza')).id;
    await inscreve(ana, serigrafia.id, true);
    await inscreve(ana, mostra.id, true);
    await inscreve(ana, passos.id, true, { situacao: SituacaoInscricao.CANCELADA });
    await inscreve(ana, ensaio.id, false);

    bruno = (await participante('Bruno Lima')).id;
    await inscreve(bruno, serigrafia.id, false, { autorizaComunicados: false });
    await inscreve(bruno, mostra.id, null, { autorizaComunicados: false });
  });

  afterAll(async () => {
    await app.close();
  });

  const historyOf = (perfil: Perfil, id: string) =>
    request(app.getHttpServer())
      .get(`/v1/participants/${id}/history`)
      .set('Authorization', `Bearer ${tokens[perfil]}`);

  it('mostra as atividades e os projetos com datas e soma as horas das presenças confirmadas por projeto e por modalidade', async () => {
    const res = await historyOf(Perfil.NUCLEO_PEDAGOGICO, ana).expect(200);
    const body = res.body as History;

    expect(body.participanteId).toBe(ana);
    expect(body.contatoAutorizado).toBe(true);
    expect(body.cargaHorariaMinutos).toBe(360);
    expect(body.atividades.map((item) => [item.titulo, item.data])).toEqual([
      ['Mostra', '2026-11-05'],
      ['Serigrafia', '2026-10-01'],
      ['Passos', '2026-09-10'],
    ]);
    expect(body.projetos).toEqual([
      expect.objectContaining({
        codigo: 'P01',
        primeiraData: '2026-10-01',
        ultimaData: '2026-11-05',
        atividades: 2,
        cargaHorariaMinutos: 210,
      }),
      expect.objectContaining({
        codigo: 'P02',
        primeiraData: '2026-09-10',
        ultimaData: '2026-09-10',
        atividades: 1,
        cargaHorariaMinutos: 150,
      }),
    ]);
    expect(body.modalidades).toEqual([
      expect.objectContaining({ nome: 'Apresentação', atividades: 1, cargaHorariaMinutos: 90 }),
      expect.objectContaining({ nome: 'Oficina', atividades: 2, cargaHorariaMinutos: 270 }),
    ]);
  });

  it('pessoa só com ausência ou inscrição sem chamada tem histórico vazio, zero hora e não recebe convite', async () => {
    const res = await historyOf(Perfil.NUCLEO_PEDAGOGICO, bruno).expect(200);

    expect(res.body).toEqual({
      participanteId: bruno,
      contatoAutorizado: false,
      cargaHorariaMinutos: 0,
      atividades: [],
      projetos: [],
      modalidades: [],
    });
  });

  it('autorização de comunicados revogada ou pessoa anonimizada não recebe convite e o histórico fica', async () => {
    await prisma.inscricao.updateMany({
      where: { participanteId: ana },
      data: { comunicadosRevogadosEm: new Date('2026-12-01T00:00:00.000Z') },
    });
    const revogada = (await historyOf(Perfil.NUCLEO_PEDAGOGICO, ana).expect(200)).body as History;
    expect(revogada.contatoAutorizado).toBe(false);
    expect(revogada.cargaHorariaMinutos).toBe(360);

    await prisma.inscricao.updateMany({
      where: { participanteId: ana },
      data: { comunicadosRevogadosEm: null },
    });
    await prisma.participante.update({ where: { id: ana }, data: { anonimizadoEm: new Date() } });
    const anonimizada = (await historyOf(Perfil.NUCLEO_PEDAGOGICO, ana).expect(200))
      .body as History;
    expect(anonimizada.contatoAutorizado).toBe(false);
    expect(anonimizada.atividades).toHaveLength(3);
  });

  it('só o Núcleo Pedagógico lê o histórico; os outros perfis recebem 403 e o anônimo 401', async () => {
    for (const perfil of Object.values(Perfil).filter((p) => p !== Perfil.NUCLEO_PEDAGOGICO)) {
      await historyOf(perfil, ana).expect(403);
    }
    await request(app.getHttpServer()).get(`/v1/participants/${ana}/history`).expect(401);
    await historyOf(Perfil.NUCLEO_PEDAGOGICO, randomUUID()).expect(404);
  });
});
