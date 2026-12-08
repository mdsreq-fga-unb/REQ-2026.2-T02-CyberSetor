import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import {
  CampoDuplicidade,
  ModalidadeAfericao,
  OrigemMeta,
  PastaArquivo,
  Perfil,
  SituacaoInscricao,
  SituacaoMeta,
  TipoInstrumento,
} from '../src/generated/prisma/enums.js';
import { addDays, todayInBrasilia } from '../src/goals/goal-deadline.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const PASSWORD = 'senha longa de quem testa';
const MISSING = '00000000-0000-4000-8000-000000000000';

interface VisibilityBody {
  perfis: string[];
  itens: { item: string; rotulo: string; permitido: Record<string, boolean> }[];
}

const date = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('O que cada perfil vê e indicadores (e2e)', () => {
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
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE trilha_auditoria, sessao, instrumento, participante, usuario, pessoa, setor RESTART IDENTITY CASCADE',
    );
    const senhaHash = await app.get(PasswordService).hash(PASSWORD);
    for (const perfil of Object.values(Perfil)) {
      const emailLogin = `${perfil.toLowerCase()}@instituto.test`;
      const dono = await prisma.pessoa.create({ data: { nome: `Pessoa ${perfil}` } });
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
      'TRUNCATE TABLE trilha_auditoria, instrumento, participante, visibilidade_perfil, modalidade RESTART IDENTITY CASCADE',
    );
    await prisma.usuario.updateMany({ data: { indicadores: [] } });
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => request(app.getHttpServer());
  const as = (perfil: Perfil) => ({
    get: (url: string) => server().get(url).set('Authorization', `Bearer ${tokens[perfil]}`),
    put: (url: string, body: object) =>
      server().put(url).set('Authorization', `Bearer ${tokens[perfil]}`).send(body),
  });

  describe('tabela de visibilidade', () => {
    it('todos consultam o padrão; só a Gestão muda, e a trilha guarda só o que mudou', async () => {
      for (const perfil of Object.values(Perfil)) {
        const tabela = (await as(perfil).get('/v1/visibility').expect(200)).body as VisibilityBody;
        expect(tabela.perfis).toEqual([
          'PRESIDENCIA_GESTAO',
          'NUCLEO_PEDAGOGICO',
          'ADMINISTRATIVO_FINANCEIRO',
          'CAPTACAO',
        ]);
        expect(tabela.itens).toHaveLength(9);
      }
      const inicial = (await as(Perfil.NUCLEO_PEDAGOGICO).get('/v1/visibility').expect(200))
        .body as VisibilityBody;
      expect(inicial.itens.find(({ item }) => item === 'COMPROVANTES_DESPESA')).toEqual({
        item: 'COMPROVANTES_DESPESA',
        rotulo: 'Comprovantes de despesa (Fluxo de caixa)',
        permitido: {
          PRESIDENCIA_GESTAO: true,
          NUCLEO_PEDAGOGICO: false,
          ADMINISTRATIVO_FINANCEIRO: true,
          CAPTACAO: false,
        },
      });

      const mudanca = {
        alteracoes: [
          { perfil: 'NUCLEO_PEDAGOGICO', item: 'COMPROVACOES_IMAGENS', permitido: false },
          { perfil: 'PRESIDENCIA_GESTAO', item: 'NOMES_PESSOAS', permitido: true },
        ],
      };
      for (const perfil of Object.values(Perfil).filter((p) => p !== Perfil.PRESIDENCIA_GESTAO)) {
        await as(perfil).put('/v1/visibility', mudanca).expect(403);
      }
      const depois = (
        await as(Perfil.PRESIDENCIA_GESTAO).put('/v1/visibility', mudanca).expect(200)
      ).body as VisibilityBody;
      expect(
        depois.itens.find(({ item }) => item === 'COMPROVACOES_IMAGENS')?.permitido
          .NUCLEO_PEDAGOGICO,
      ).toBe(false);
      const trilha = await prisma.trilhaAuditoria.findMany({
        where: { acao: 'VISIBILITY_UPDATED' },
      });
      expect(trilha).toHaveLength(1);
      expect(trilha[0].depois).toEqual({
        alteracoes: [
          { perfil: 'NUCLEO_PEDAGOGICO', item: 'COMPROVACOES_IMAGENS', permitido: false },
        ],
      });

      await as(Perfil.PRESIDENCIA_GESTAO).put('/v1/visibility', mudanca).expect(200);
      expect(await prisma.trilhaAuditoria.count({ where: { acao: 'VISIBILITY_UPDATED' } })).toBe(1);
    });

    it('item que volta ao padrão sai da tabela gravada, e o item mudado continua gravado', async () => {
      const gestao = as(Perfil.PRESIDENCIA_GESTAO);
      const novasNaTrilha = (vistas: { id: string }[]) =>
        prisma.trilhaAuditoria.findMany({
          where: { acao: 'VISIBILITY_UPDATED', id: { notIn: vistas.map(({ id }) => id) } },
          select: { id: true, depois: true },
        });
      await gestao
        .put('/v1/visibility', {
          alteracoes: [
            { perfil: 'ADMINISTRATIVO_FINANCEIRO', item: 'NOMES_PESSOAS', permitido: true },
            { perfil: 'CAPTACAO', item: 'COMPROVANTES_DESPESA', permitido: true },
          ],
        })
        .expect(200);
      const aoLigar = await novasNaTrilha([]);
      const tabela = (
        await gestao
          .put('/v1/visibility', {
            alteracoes: [
              { perfil: 'ADMINISTRATIVO_FINANCEIRO', item: 'NOMES_PESSOAS', permitido: false },
            ],
          })
          .expect(200)
      ).body as VisibilityBody;

      expect(
        tabela.itens.find(({ item }) => item === 'NOMES_PESSOAS')?.permitido
          .ADMINISTRATIVO_FINANCEIRO,
      ).toBe(false);
      const gravadas = await prisma.visibilidadePerfil.findMany({
        select: { perfil: true, item: true, permitido: true },
      });
      expect(gravadas).toEqual([
        { perfil: 'CAPTACAO', item: 'COMPROVANTES_DESPESA', permitido: true },
      ]);
      expect(aoLigar.map(({ depois }) => depois)).toEqual([
        {
          alteracoes: [
            { perfil: 'ADMINISTRATIVO_FINANCEIRO', item: 'NOMES_PESSOAS', permitido: true },
            { perfil: 'CAPTACAO', item: 'COMPROVANTES_DESPESA', permitido: true },
          ],
        },
      ]);
      expect((await novasNaTrilha(aoLigar)).map(({ depois }) => depois)).toEqual([
        {
          alteracoes: [
            { perfil: 'ADMINISTRATIVO_FINANCEIRO', item: 'NOMES_PESSOAS', permitido: false },
          ],
        },
      ]);
    });

    it('recusa perfil fora da tabela e item desconhecido', async () => {
      const foraDaTabela = await as(Perfil.PRESIDENCIA_GESTAO)
        .put('/v1/visibility', {
          alteracoes: [{ perfil: 'CONCEDENTE_AUDITORIA', item: 'NOMES_PESSOAS', permitido: true }],
        })
        .expect(400);
      expect((foraDaTabela.body as { code: string }).code).toBe('PROFILE_NOT_CONFIGURABLE');
      await as(Perfil.PRESIDENCIA_GESTAO)
        .put('/v1/visibility', {
          alteracoes: [{ perfil: 'NUCLEO_PEDAGOGICO', item: 'SALARIOS', permitido: true }],
        })
        .expect(400);
      await as(Perfil.PRESIDENCIA_GESTAO).put('/v1/visibility', { alteracoes: [] }).expect(400);
    });
  });

  describe('indicadores do projeto', () => {
    it('calcula participação, metas por situação, comprovações por meta e inscrições abertas', async () => {
      const today = todayInBrasilia();
      const instrumento = await prisma.instrumento.create({
        data: {
          tipo: TipoInstrumento.EMENDA,
          orgaoConcedente: 'Secretaria de Cultura e Economia Criativa do DF',
          numeroProcesso: '00150-00001234/2026-11',
          valorGlobal: '150000.00',
          dataCelebracao: date(addDays(today, -200)),
          vigenciaInicio: date(addDays(today, -100)),
          vigenciaFim: date(addDays(today, 200)),
        },
      });
      const projeto = await prisma.projeto.create({
        data: {
          instrumentoId: instrumento.id,
          coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          codigo: 'P01',
          titulo: 'Escola Carnavalesca',
          inicio: date(addDays(today, -90)),
          fim: date(addDays(today, 90)),
        },
      });
      const oficina = await prisma.modalidade.create({ data: { nome: 'Oficina contínua' } });
      const atividade = async (titulo: string, dia: string) =>
        (
          await prisma.atividade.create({
            data: {
              projetoId: projeto.id,
              modalidadeId: oficina.id,
              responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
              titulo,
              data: date(dia),
              local: 'Setor Comercial Sul',
            },
          })
        ).id;
      const comChamada = await atividade('Ensaio 1', addDays(today, -7));
      const semChamada = await atividade('Ensaio 2', addDays(today, -1));
      const futura = await atividade('Ensaio 3', addDays(today, 7));

      const participante = async (nome: string) =>
        (
          await prisma.participante.create({
            data: { nome, telefone: '61999998888', dataNascimento: date('1995-04-10') },
          })
        ).id;
      const ana = await participante('Ana');
      const bia = await participante('Bia');
      const caio = await participante('Caio');
      const inscreve = async (atividadeId: string, participanteId: string, chave: string) =>
        (
          await prisma.inscricao.create({
            data: {
              atividadeId,
              participanteId,
              situacao: SituacaoInscricao.CONFIRMADA,
              chaveDuplicidade: chave,
              versaoAviso: 'v1',
              avisoApresentadoEm: new Date(),
              autorizaComunicados: false,
              autorizaImagem: false,
            },
          })
        ).id;
      const anaNoEnsaio1 = await inscreve(comChamada, ana, 'ana');
      await inscreve(comChamada, bia, 'bia');
      const caioNoEnsaio1 = await inscreve(comChamada, caio, 'caio');
      await inscreve(semChamada, bia, 'bia');
      await prisma.presenca.createMany({
        data: [
          {
            id: randomUUID(),
            atividadeId: comChamada,
            inscricaoId: anaNoEnsaio1,
            presente: true,
            marcadoEm: new Date(),
            registradoPorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          },
          {
            id: randomUUID(),
            atividadeId: comChamada,
            inscricaoId: caioNoEnsaio1,
            presente: true,
            marcadoEm: new Date(),
            registradoPorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          },
          {
            id: randomUUID(),
            atividadeId: comChamada,
            nomeAvulso: 'Rui',
            presente: true,
            marcadoEm: new Date(),
            registradoPorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          },
          {
            id: randomUUID(),
            atividadeId: comChamada,
            nomeAvulso: 'Lia',
            presente: false,
            marcadoEm: new Date(),
            registradoPorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          },
        ],
      });
      await prisma.inscricao.update({
        where: { id: caioNoEnsaio1 },
        data: { situacao: SituacaoInscricao.CANCELADA },
      });
      await prisma.configuracaoInscricao.create({
        data: {
          atividadeId: futura,
          vagas: 10,
          camposAdicionais: ['EMAIL'],
          campoDuplicidade: CampoDuplicidade.EMAIL,
          codigoPublico: 'codigoIndicador1',
        },
      });

      const completa = {
        indicador: 'Ensaios feitos',
        modalidadeAfericao: ModalidadeAfericao.QUALITATIVA,
        formaComprovacao: 'Lista de presença',
        periodoInicio: date(addDays(today, -60)),
        periodoFim: date(addDays(today, 60)),
      };
      const meta = (ordem: number, objetivo: string, extra: object = {}) =>
        prisma.meta.create({
          data: {
            projetoId: projeto.id,
            ordem,
            origem: OrigemMeta.EDITAL,
            objetivo,
            descricao: objetivo,
            ...extra,
          },
        });
      const mae = await meta(1, 'Desfile');
      const etapa = await meta(1, 'Ensaios', {
        ...completa,
        metaPaiId: mae.id,
        situacao: SituacaoMeta.EM_ANDAMENTO,
      });
      await meta(2, 'Figurino');
      const arquivo = await prisma.arquivoProjeto.create({
        data: {
          projetoId: projeto.id,
          pasta: PastaArquivo.EXECUCAO_TECNICA,
          dataReferencia: date(today),
          descricao: 'Lista do ensaio',
          chave: `teste/${randomUUID()}`,
          nomeArquivo: 'lista.pdf',
          tipoConteudo: 'application/pdf',
          tamanho: 10,
          sha256: 'a'.repeat(64),
          enviadoPorId: ids[Perfil.NUCLEO_PEDAGOGICO],
        },
      });
      await prisma.arquivoProjetoMeta.create({ data: { arquivoId: arquivo.id, metaId: etapa.id } });

      for (const perfil of [
        Perfil.PRESIDENCIA_GESTAO,
        Perfil.NUCLEO_PEDAGOGICO,
        Perfil.ADMINISTRATIVO_FINANCEIRO,
      ]) {
        const res = await as(perfil).get(`/v1/projects/${projeto.id}/indicators`).expect(200);
        expect(res.body).toMatchObject({
          projetoId: projeto.id,
          participacaoPorAtividade: [
            {
              atividadeId: comChamada,
              chamadaFeita: true,
              presentes: 2,
              confirmadas: 2,
              avulsos: 1,
              modalidade: 'Oficina contínua',
            },
            {
              atividadeId: semChamada,
              chamadaFeita: false,
              presentes: 0,
              confirmadas: 1,
              avulsos: 0,
            },
          ],
          participacaoPorModalidade: [
            { modalidadeId: oficina.id, nome: 'Oficina contínua', atividades: 2, pessoas: 4 },
          ],
          metasPorSituacao: { rascunho: 1, PENDENTE: 0, EM_ANDAMENTO: 1, CONCLUIDA: 0 },
          comprovacoesPorMeta: [
            { metaId: etapa.id, numero: '1.1', objetivo: 'Ensaios', comprovacoes: 1 },
            { numero: '2', objetivo: 'Figurino', comprovacoes: 0 },
          ],
          inscricoesAbertas: 1,
        });
      }
      for (const perfil of [
        Perfil.CONCEDENTE_AUDITORIA,
        Perfil.ADMINISTRACAO_SISTEMA,
        Perfil.CAPTACAO,
      ]) {
        await as(perfil).get(`/v1/projects/${projeto.id}/indicators`).expect(403);
      }
      await as(Perfil.PRESIDENCIA_GESTAO).get(`/v1/projects/${MISSING}/indicators`).expect(404);
    });
  });

  describe('indicadores escolhidos pela pessoa', () => {
    it('começa no padrão do perfil e guarda a escolha da pessoa', async () => {
      const inicial = await as(Perfil.ADMINISTRATIVO_FINANCEIRO)
        .get('/v1/users/me/indicators')
        .expect(200);
      expect(inicial.body).toEqual({
        indicadores: ['METAS_POR_SITUACAO', 'COMPROVACOES_POR_META'],
        disponiveis: [
          'PARTICIPACAO_POR_ATIVIDADE',
          'PARTICIPACAO_POR_MODALIDADE',
          'METAS_POR_SITUACAO',
          'COMPROVACOES_POR_META',
          'INSCRICOES_ABERTAS',
        ],
        padrao: true,
      });

      const salvo = await as(Perfil.ADMINISTRATIVO_FINANCEIRO)
        .put('/v1/users/me/indicators', { indicadores: ['INSCRICOES_ABERTAS'] })
        .expect(200);
      expect(salvo.body).toMatchObject({ indicadores: ['INSCRICOES_ABERTAS'], padrao: false });
      const outraPessoa = await as(Perfil.PRESIDENCIA_GESTAO)
        .get('/v1/users/me/indicators')
        .expect(200);
      expect((outraPessoa.body as { padrao: boolean }).padrao).toBe(true);
    });

    it('recusa indicador desconhecido, repetido, lista vazia e indicador fora do perfil', async () => {
      const put = (perfil: Perfil, indicadores: unknown) =>
        as(perfil).put('/v1/users/me/indicators', { indicadores });
      await put(Perfil.NUCLEO_PEDAGOGICO, ['HORAS_DA_EQUIPE']).expect(400);
      await put(Perfil.NUCLEO_PEDAGOGICO, ['METAS_POR_SITUACAO', 'METAS_POR_SITUACAO']).expect(400);
      await put(Perfil.NUCLEO_PEDAGOGICO, []).expect(400);
      const captacao = await put(Perfil.CAPTACAO, ['METAS_POR_SITUACAO']).expect(400);
      expect((captacao.body as { code: string }).code).toBe('INDICATOR_NOT_AVAILABLE');
      const vazio = await as(Perfil.CAPTACAO).get('/v1/users/me/indicators').expect(200);
      expect(vazio.body).toEqual({ indicadores: [], disponiveis: [], padrao: true });
    });
  });
});
