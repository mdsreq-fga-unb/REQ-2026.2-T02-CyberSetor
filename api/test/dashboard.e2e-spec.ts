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
const DAY = 24 * 60 * 60 * 1000;
// 03/12/2026, 23:30 em Brasília: já é 04/12 em UTC.
const NOW = new Date('2026-12-04T02:30:00.000Z');

interface Panel {
  hoje: string;
  resumo: Record<string, number>;
  prazos: {
    objetivo: string;
    numero: string;
    projeto: { codigo: string };
    alerta: string | null;
    responsavel: { nome: string; ativo: boolean } | null;
  }[];
  semResponsavel: {
    objetivo: string;
    ordem: number;
    numero: string;
    projeto: { codigo: string };
  }[];
  proximasAtividades: {
    titulo: string;
    inscricao: {
      aberta: boolean;
      vagas: number;
      inscritos: number;
      linkPublico: string;
    } | null;
  }[];
  inscricoesAbertas: { titulo: string; inscritos: number; linkPublico: string }[];
  vigencias: { numeroProcesso: string }[];
}

interface Dashboard {
  usuario: { nome: string; perfil: string; setor: { nome: string } | null };
  painel: Panel | null;
  contas: { ativas: number; bloqueadas: number; aguardandoPrimeiroAcesso: number } | null;
}

function brasilia(offsetDays: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    new Date(Date.now() + offsetDays * DAY),
  );
}

const day = (offsetDays: number) => new Date(`${brasilia(offsetDays)}T00:00:00.000Z`);

describe('Painel da tela inicial (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  const ids = {} as Record<Perfil, string>;

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app, { corsOrigin: '' });
    await app.init();
    prisma = app.get(PrismaService);
    const passwords = app.get(PasswordService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, sessao, inscricao, participante, configuracao_inscricao, atividade_meta, atividade, modalidade, resultado_meta, meta_requisito, meta, projeto, requisito_instrumento, instrumento, usuario, pessoa, setor RESTART IDENTITY CASCADE',
    );
    const senhaHash = await passwords.hash(PASSWORD);
    const setor = await prisma.setor.create({ data: { nome: 'Pedagógico' } });
    for (const perfil of Object.values(Perfil)) {
      const pessoa = await prisma.pessoa.create({
        data: {
          nome: `Pessoa ${perfil}`,
          setorId: perfil === Perfil.NUCLEO_PEDAGOGICO ? setor.id : null,
        },
      });
      const emailLogin = `${perfil.toLowerCase()}@instituto.test`;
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
    // Conta que ainda não trocou a senha temporária e conta bloqueada, para o resumo da administração.
    const novata = await prisma.pessoa.create({ data: { nome: 'Novata' } });
    await prisma.usuario.create({
      data: {
        pessoaId: novata.id,
        emailLogin: 'novata@instituto.test',
        senhaHash,
        perfil: Perfil.NUCLEO_PEDAGOGICO,
        deveTrocarSenha: true,
        bloqueadoAte: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    const instrumento = async (numeroProcesso: string, ativo: boolean, fim: number) =>
      prisma.instrumento.create({
        data: {
          tipo: TipoInstrumento.PARCERIA,
          orgaoConcedente: 'Secretaria de Cultura',
          numeroProcesso,
          valorGlobal: '100000.00',
          dataCelebracao: day(-200),
          vigenciaInicio: day(-180),
          vigenciaFim: day(fim),
          ativo,
        },
      });
    const ativo = await instrumento('P-ATIVO', true, 200);
    await instrumento('P-PROXIMO', true, 40);
    const inativo = await instrumento('P-INATIVO', false, 10);

    const projeto = async (instrumentoId: string, codigo: string) =>
      prisma.projeto.create({
        data: {
          instrumentoId,
          coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          codigo,
          titulo: `Projeto ${codigo}`,
          inicio: day(-170),
          fim: day(190),
        },
      });
    const p1 = await projeto(ativo.id, 'P01');
    const p2 = await projeto(inativo.id, 'P02');

    const meta = async (
      projetoId: string,
      ordem: number,
      objetivo: string,
      fim: number | null,
      extra: { responsavelId?: string | null; situacao?: 'CONCLUIDA' } = {},
    ) =>
      prisma.meta.create({
        data: {
          projetoId,
          ordem,
          origem: 'EDITAL',
          objetivo,
          descricao: objetivo,
          periodoFim: fim === null ? null : day(fim),
          responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
          ...extra,
        },
      });
    await meta(p1.id, 1, 'Vencida', -3);
    await meta(p1.id, 2, 'Vencendo sem responsavel', 10, { responsavelId: null });
    await meta(p1.id, 3, 'Futura', 90);
    await meta(p1.id, 4, 'Concluida vencida', -5, { situacao: 'CONCLUIDA' });
    await meta(p1.id, 5, 'Vence hoje', 0, { responsavelId: ids[Perfil.PRESIDENCIA_GESTAO] });
    await meta(p2.id, 1, 'De instrumento inativo', -1);
    await meta(p1.id, 6, 'Vence no limite', 30);
    await meta(p1.id, 7, 'Fora da janela', 31);
    // Vencidas antigas não podem esconder as que ainda vão vencer.
    for (let i = 0; i < 6; i += 1) await meta(p1.id, 10 + i, `Antiga ${i}`, -40 - i);
    const desativada = await prisma.pessoa.create({ data: { nome: 'Ex-educadora' } });
    const exConta = await prisma.usuario.create({
      data: {
        pessoaId: desativada.id,
        emailLogin: 'ex@instituto.test',
        senhaHash,
        perfil: Perfil.NUCLEO_PEDAGOGICO,
        deveTrocarSenha: false,
        ativo: false,
      },
    });
    await meta(p1.id, 8, 'Responsavel desativado', 15, { responsavelId: exConta.id });

    const modalidade = await prisma.modalidade.create({ data: { nome: 'Oficina' } });
    const atividade = async (projetoId: string, titulo: string, offset: number) =>
      prisma.atividade.create({
        data: {
          projetoId,
          modalidadeId: modalidade.id,
          responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
          titulo,
          data: day(offset),
          local: 'Sede',
        },
      });
    const aberta = await atividade(p1.id, 'Oficina com inscricao', 5);
    const roda = await atividade(p1.id, 'Roda de conversa', 20);
    const mostra = await atividade(p1.id, 'Mostra distante', 60);
    const inativa = await atividade(p2.id, 'Do instrumento inativo', 3);
    const ontem = await atividade(p1.id, 'Oficina de ontem', -1);
    const inscricao = (atividadeId: string, codigoPublico: string, aberta = true) =>
      prisma.configuracaoInscricao.create({
        data: {
          confirmacaoPelaEquipe: false,
          atividadeId,
          aberta,
          vagas: 30,
          camposAdicionais: [],
          campoDuplicidade: 'EMAIL',
          codigoPublico,
        },
      });
    await inscricao(aberta.id, 'codigoPainel0001');
    await inscricao(roda.id, 'codigoPainel0002', false);
    await inscricao(mostra.id, 'codigoPainel0003');
    await inscricao(inativa.id, 'codigoPainel0004');
    await inscricao(ontem.id, 'codigoPainel0005');
    for (const nome of ['Ana', 'Bia']) {
      const participante = await prisma.participante.create({
        data: { nome, telefone: '61999998888', dataNascimento: new Date('2000-01-01') },
      });
      await prisma.inscricao.create({
        data: {
          atividadeId: aberta.id,
          participanteId: participante.id,
          chaveDuplicidade: `${nome}@exemplo.test`,
          versaoAviso: 'v1',
          avisoApresentadoEm: new Date(),
          autorizaComunicados: false,
          autorizaImagem: false,
        },
      });
    }
  });

  afterAll(async () => {
    vi.useRealTimers();
    await app.close();
  });

  const get = (perfil: Perfil) =>
    request(app.getHttpServer())
      .get('/v1/dashboard')
      .set('Authorization', `Bearer ${tokens[perfil]}`)
      .expect(200)
      .then((res) => res.body as Dashboard);

  it('quem acompanha metas recebe o painel com as contagens de hoje em Brasilia', async () => {
    const body = await get(Perfil.NUCLEO_PEDAGOGICO);
    expect(body.usuario).toMatchObject({
      nome: 'Pessoa NUCLEO_PEDAGOGICO',
      perfil: 'NUCLEO_PEDAGOGICO',
      setor: { nome: 'Pedagógico' },
    });
    expect(body.contas).toBeNull();
    expect(body.painel?.hoje).toBe(brasilia(0));
    expect(body.painel?.resumo).toEqual({
      minhasMetas: 10,
      metasVencendo: 4,
      metasVencidas: 7,
      metasSemResponsavel: 1,
      inscricoesAbertas: 2,
      atividadesProximas: 2,
    });
  });

  it('prazos em ordem, com o alerta; concluida e instrumento inativo ficam fora', async () => {
    const painel = (await get(Perfil.PRESIDENCIA_GESTAO)).painel!;
    // Três vagas para as que ainda vão vencer; as vencidas mais recentes ocupam o resto.
    expect(painel.prazos.map((m) => [m.objetivo, m.alerta])).toEqual([
      ['Antiga 1', 'VENCIDA'],
      ['Antiga 0', 'VENCIDA'],
      ['Vencida', 'VENCIDA'],
      ['Vence hoje', 'VENCENDO'],
      ['Vencendo sem responsavel', 'VENCENDO'],
      ['Responsavel desativado', 'VENCENDO'],
    ]);
    expect(painel.prazos[4].responsavel).toBeNull();
    expect(painel.prazos[3].responsavel).toEqual(
      expect.objectContaining({ nome: 'Pessoa PRESIDENCIA_GESTAO', ativo: true }),
    );
    expect(painel.prazos[5].responsavel).toEqual(
      expect.objectContaining({ nome: 'Ex-educadora', ativo: false }),
    );
    expect(painel.semResponsavel.map((m) => m.objetivo)).toEqual(['Vencendo sem responsavel']);
    expect(painel.resumo.minhasMetas).toBe(1);
  });

  it('proximas atividades em 30 dias com a inscricao e as vigencias do fim mais proximo', async () => {
    const painel = (await get(Perfil.ADMINISTRATIVO_FINANCEIRO)).painel!;
    expect(painel.proximasAtividades).toEqual([
      expect.objectContaining({
        titulo: 'Oficina com inscricao',
        inscricao: {
          aberta: true,
          vagas: 30,
          inscritos: 2,
          linkPublico: '/inscrever/codigoPainel0001',
        },
      }),
      expect.objectContaining({
        titulo: 'Roda de conversa',
        inscricao: expect.objectContaining({ aberta: false, inscritos: 0 }) as unknown,
      }),
    ]);
    expect(painel.vigencias.map((v) => v.numeroProcesso)).toEqual(['P-PROXIMO', 'P-ATIVO']);
    // Abertas de hoje em diante, inclusive além de 30 dias; encerrada, passada e de instrumento inativo ficam fora.
    expect(painel.inscricoesAbertas).toEqual([
      expect.objectContaining({
        titulo: 'Oficina com inscricao',
        inscritos: 2,
        linkPublico: '/inscrever/codigoPainel0001',
      }),
      expect.objectContaining({ titulo: 'Mostra distante', inscritos: 0 }),
    ]);
  });

  it('administracao recebe o resumo das contas, sem o painel', async () => {
    const body = await get(Perfil.ADMINISTRACAO_SISTEMA);
    expect(body.painel).toBeNull();
    expect(body.contas).toEqual({ ativas: 7, bloqueadas: 1, aguardandoPrimeiroAcesso: 1 });
  });

  it('orgao concedente recebe so a identificacao; sem sessao, 401', async () => {
    const body = await get(Perfil.CONCEDENTE_AUDITORIA);
    expect(body).toEqual({
      usuario: { nome: 'Pessoa CONCEDENTE_AUDITORIA', perfil: 'CONCEDENTE_AUDITORIA', setor: null },
      painel: null,
      contas: null,
    });
    await request(app.getHttpServer()).get('/v1/dashboard').expect(401);
  });

  describe('número da meta e da etapa', () => {
    beforeAll(async () => {
      const instrumento = await prisma.instrumento.create({
        data: {
          tipo: TipoInstrumento.PARCERIA,
          orgaoConcedente: 'Secretaria de Cultura',
          numeroProcesso: 'P-NUMERO',
          valorGlobal: '50000.00',
          dataCelebracao: new Date('2026-01-05T00:00:00.000Z'),
          vigenciaInicio: new Date('2026-01-10T00:00:00.000Z'),
          vigenciaFim: new Date('2027-12-31T00:00:00.000Z'),
        },
      });
      const projeto = await prisma.projeto.create({
        data: {
          instrumentoId: instrumento.id,
          coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          codigo: 'N01',
          titulo: 'Projeto N01',
          inicio: new Date('2026-02-01T00:00:00.000Z'),
          fim: new Date('2027-11-30T00:00:00.000Z'),
        },
      });
      const meta = async (ordem: number, objetivo: string, metaPaiId: string | null = null) =>
        prisma.meta.create({
          data: {
            projetoId: projeto.id,
            metaPaiId,
            ordem,
            origem: 'EDITAL',
            objetivo,
            descricao: objetivo,
          },
        });
      await meta(2, 'Meta sem etapas');
      const mae = await meta(4, 'Meta com etapa');
      await meta(1, 'Primeira etapa', mae.id);
      await meta(2, 'Segunda etapa', mae.id);
      const depois = await meta(5, 'Meta depois das etapas');
      await meta(1, 'Etapa da meta 5', depois.id);
      const vizinho = await prisma.projeto.create({
        data: {
          instrumentoId: instrumento.id,
          coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          codigo: 'M01',
          titulo: 'Projeto M01',
          inicio: new Date('2026-02-01T00:00:00.000Z'),
          fim: new Date('2027-11-30T00:00:00.000Z'),
        },
      });
      // O maior id possível: só o código do projeto põe esta meta antes da N01.
      await prisma.meta.create({
        data: {
          id: 'ffffffff-ffff-4fff-bfff-ffffffffffff',
          projetoId: vizinho.id,
          ordem: 2,
          origem: 'EDITAL',
          objetivo: 'Meta 2 do outro projeto',
          descricao: 'Meta 2 do outro projeto',
        },
      });
      // Com prazo antes de todas as outras sem responsável: ficam no topo, longe do corte.
      const datado = await prisma.projeto.create({
        data: {
          instrumentoId: instrumento.id,
          coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          codigo: 'L01',
          titulo: 'Projeto L01',
          inicio: new Date('2026-02-01T00:00:00.000Z'),
          fim: new Date('2027-11-30T00:00:00.000Z'),
        },
      });
      const comPrazo = async (
        ordem: number,
        objetivo: string,
        fim: string,
        extra: { metaPaiId?: string; responsavelId?: string } = {},
      ) =>
        prisma.meta.create({
          data: {
            projetoId: datado.id,
            ordem,
            origem: 'EDITAL',
            objetivo,
            descricao: objetivo,
            periodoFim: new Date(`${fim}T00:00:00.000Z`),
            ...extra,
          },
        });
      await comPrazo(7, 'Meta datada sem etapas', '2026-12-05');
      const datadaComEtapa = await comPrazo(8, 'Meta datada com etapa', '2026-12-06', {
        responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
      });
      await comPrazo(1, 'Etapa datada', '2026-12-06', { metaPaiId: datadaComEtapa.id });
    });

    it('metas sem responsavel trazem o numero da etapa pela meta mae', async () => {
      const painel = (await get(Perfil.PRESIDENCIA_GESTAO)).painel!;
      expect(
        painel.semResponsavel.slice(0, 2).map((goal) => [goal.objetivo, goal.numero, goal.ordem]),
      ).toEqual([
        ['Meta datada sem etapas', '7', 7],
        ['Etapa datada', '8.1', 1],
      ]);
    });

    it('metas sem responsavel seguem o plano no empate de prazo e o corte fica com as primeiras', async () => {
      const painel = (await get(Perfil.PRESIDENCIA_GESTAO)).painel!;
      expect(painel.semResponsavel.map((goal) => [goal.projeto.codigo, goal.numero])).toEqual([
        ['L01', '7'],
        ['L01', '8.1'],
        ['P01', '2'],
        ['M01', '2'],
        ['N01', '2'],
      ]);
    });
  });

  describe('empate de prazo na borda do corte', () => {
    beforeAll(async () => {
      const instrumento = await prisma.instrumento.create({
        data: {
          tipo: TipoInstrumento.PARCERIA,
          orgaoConcedente: 'Secretaria de Cultura',
          numeroProcesso: 'P-EMPATE',
          valorGlobal: '50000.00',
          dataCelebracao: new Date('2026-01-05T00:00:00.000Z'),
          vigenciaInicio: new Date('2026-01-10T00:00:00.000Z'),
          vigenciaFim: new Date('2027-12-31T00:00:00.000Z'),
        },
      });
      const projeto = async (codigo: string) =>
        prisma.projeto.create({
          data: {
            instrumentoId: instrumento.id,
            coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
            codigo,
            titulo: `Projeto ${codigo}`,
            inicio: new Date('2026-02-01T00:00:00.000Z'),
            fim: new Date('2027-11-30T00:00:00.000Z'),
          },
        });
      const e01 = await projeto('E01');
      const d01 = await projeto('D01');
      const meta = async (
        projetoId: string,
        ordem: number,
        fim: string,
        metaPaiId: string | null = null,
      ) =>
        prisma.meta.create({
          data: {
            projetoId,
            metaPaiId,
            ordem,
            origem: 'EDITAL',
            objetivo: `Meta ${ordem} com prazo ${fim}`,
            descricao: 'Empate de prazo',
            periodoFim: new Date(`${fim}T00:00:00.000Z`),
            responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
          },
        });
      await meta(e01.id, 9, '2026-12-02');
      const tres = await meta(e01.id, 3, '2026-12-01');
      await meta(e01.id, 1, '2026-12-01', tres.id);
      await meta(e01.id, 8, '2026-12-01');
      await meta(d01.id, 3, '2026-12-01');
      const seis = await meta(e01.id, 6, '2026-12-03');
      await meta(e01.id, 1, '2026-12-03', seis.id);
      await meta(d01.id, 6, '2026-12-03');
    });

    it('vencidas e as que vao vencer ficam com as primeiras do plano no empate da borda', async () => {
      const painel = (await get(Perfil.PRESIDENCIA_GESTAO)).painel!;
      expect(painel.hoje).toBe('2026-12-03');
      // Tres vagas para cada lado: 3.1 e 8 ficam fora das vencidas, 6.1 das que vao vencer.
      expect(painel.prazos.map((goal) => [goal.projeto.codigo, goal.numero, goal.alerta])).toEqual([
        ['D01', '3', 'VENCIDA'],
        ['E01', '3', 'VENCIDA'],
        ['E01', '9', 'VENCIDA'],
        ['P01', '5', 'VENCENDO'],
        ['D01', '6', 'VENCENDO'],
        ['E01', '6', 'VENCENDO'],
      ]);
    });
  });
});
