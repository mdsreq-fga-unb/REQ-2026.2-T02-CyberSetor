import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { OrigemMeta, Perfil, TipoInstrumento } from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const PASSWORD = 'senha longa de quem testa';
const MISSING = '00000000-0000-4000-8000-000000000000';

const PDF = Buffer.from('%PDF-1.7\n1 0 obj << >> endobj\n%%EOF\n');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

interface FileBody {
  id: string;
  projetoId: string;
  pasta: string;
  metas: { id: string; ordem: number; objetivo: string }[];
  atividade: { id: string; titulo: string } | null;
  dataReferencia: string;
  descricao: string;
  nomeArquivo: string;
  tipoConteudo: string;
  tamanho: number;
  enviadoPor: { id: string; nome: string };
  url?: string;
}

interface ErrorBody {
  code: string;
}

describe('Arquivos do projeto e comprovacao da meta (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  const ids = {} as Record<Perfil, string>;
  let instrumentoId: string;
  let projetoId: string;
  let outroProjetoId: string;
  let metaId: string;
  let outraMetaId: string;
  let metaDeOutroProjetoId: string;
  let atividadeId: string;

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
      ids[perfil] = (
        await prisma.usuario.create({
          data: { pessoaId: pessoa.id, emailLogin, senhaHash, perfil, deveTrocarSenha: false },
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
      'TRUNCATE TABLE trilha_auditoria, arquivo_projeto_meta, arquivo_projeto, atividade_meta, atividade, modalidade, meta_requisito, meta, projeto, requisito_instrumento, instrumento RESTART IDENTITY CASCADE',
    );
    instrumentoId = (
      await prisma.instrumento.create({
        data: {
          tipo: TipoInstrumento.EMENDA,
          orgaoConcedente: 'Secretaria de Cultura',
          numeroProcesso: '00150-00001234/2026-11',
          valorGlobal: '150000.00',
          dataCelebracao: new Date('2026-03-10'),
          vigenciaInicio: new Date('2026-04-01'),
          vigenciaFim: new Date('2027-03-31'),
        },
      })
    ).id;
    const projeto = (codigo: string) =>
      prisma.projeto.create({
        data: {
          instrumentoId,
          coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          codigo,
          titulo: `Projeto ${codigo}`,
          inicio: new Date('2026-05-01'),
          fim: new Date('2026-12-15'),
        },
      });
    projetoId = (await projeto('P01')).id;
    outroProjetoId = (await projeto('P02')).id;
    const meta = (projeto: string, ordem: number) =>
      prisma.meta.create({
        data: {
          projetoId: projeto,
          ordem,
          origem: OrigemMeta.PROJETO,
          objetivo: `Objetivo ${ordem}`,
          descricao: `Meta ${ordem}`,
        },
      });
    metaId = (await meta(projetoId, 1)).id;
    outraMetaId = (await meta(projetoId, 2)).id;
    metaDeOutroProjetoId = (await meta(outroProjetoId, 1)).id;
    const modalidade = await prisma.modalidade.create({ data: { nome: 'Oficina' } });
    atividadeId = (
      await prisma.atividade.create({
        data: {
          projetoId,
          modalidadeId: modalidade.id,
          responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
          titulo: 'Oficina de serigrafia',
          data: new Date('2026-11-10'),
          local: 'Setor Comercial Sul',
        },
      })
    ).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const server = () => request(app.getHttpServer());
  const auth = (perfil: Perfil) => `Bearer ${tokens[perfil]}`;

  function enviar(
    perfil: Perfil,
    campos: Record<string, string | string[]>,
    arquivo: Buffer | null = PDF,
    nome = 'lista de presença.pdf',
    projeto = projetoId,
  ) {
    let req = server().post(`/v1/projects/${projeto}/files`).set('Authorization', auth(perfil));
    for (const [campo, valor] of Object.entries(campos)) {
      for (const item of Array.isArray(valor) ? valor : [valor]) req = req.field(campo, item);
    }
    if (arquivo) {
      req = req.attach('arquivo', arquivo, {
        filename: nome,
        contentType: 'application/octet-stream',
      });
    }
    return req;
  }

  const BASE = {
    pasta: 'EXECUCAO_TECNICA',
    dataReferencia: '2026-10-05',
    descricao: 'Lista de presença da oficina',
  };

  const listar = (perfil: Perfil, query = '') =>
    server().get(`/v1/projects/${projetoId}/files${query}`).set('Authorization', auth(perfil));

  it('anexa a comprovacao a metas e a atividade, com autor e trilha', async () => {
    const res = await enviar(Perfil.NUCLEO_PEDAGOGICO, {
      ...BASE,
      metaIds: [metaId, outraMetaId],
      atividadeId,
    }).expect(201);

    const body = res.body as FileBody;
    expect(body).toMatchObject({
      projetoId,
      pasta: 'EXECUCAO_TECNICA',
      dataReferencia: '2026-10-05',
      descricao: 'Lista de presença da oficina',
      nomeArquivo: 'lista de presença.pdf',
      tipoConteudo: 'application/pdf',
      tamanho: PDF.length,
      atividade: { id: atividadeId, titulo: 'Oficina de serigrafia' },
      enviadoPor: { id: ids[Perfil.NUCLEO_PEDAGOGICO], nome: 'Pessoa NUCLEO_PEDAGOGICO' },
    });
    expect(body.metas.map((m) => m.id)).toEqual([metaId, outraMetaId]);
    const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { acao: 'PROJECT_FILE_UPLOADED', entidadeId: body.id },
    });
    expect(trilha.usuarioId).toBe(ids[Perfil.NUCLEO_PEDAGOGICO]);

    const metas = (
      await server()
        .get(`/v1/projects/${projetoId}/goals`)
        .set('Authorization', auth(Perfil.PRESIDENCIA_GESTAO))
        .expect(200)
    ).body as { id: string; comprovacoes: number }[];
    expect(metas.map((m) => [m.id, m.comprovacoes])).toEqual([
      [metaId, 1],
      [outraMetaId, 1],
    ]);
  });

  it('aceita metas separadas por virgula, JPG e PNG, e lista da data mais recente', async () => {
    await enviar(
      Perfil.PRESIDENCIA_GESTAO,
      { ...BASE, dataReferencia: '2026-09-01', metaIds: `${metaId},${outraMetaId}` },
      JPG,
      'foto.jpeg',
    ).expect(201);
    await enviar(
      Perfil.PRESIDENCIA_GESTAO,
      { ...BASE, dataReferencia: '2026-10-20', pasta: 'COMUNICACAO' },
      PNG,
      'cartaz.png',
    ).expect(201);
    await enviar(Perfil.PRESIDENCIA_GESTAO, { ...BASE, metaIds: metaId }).expect(201);

    const todos = (await listar(Perfil.ADMINISTRATIVO_FINANCEIRO).expect(200)).body as FileBody[];
    expect(todos.map((f) => [f.dataReferencia, f.nomeArquivo])).toEqual([
      ['2026-10-20', 'cartaz.png'],
      ['2026-10-05', 'lista de presença.pdf'],
      ['2026-09-01', 'foto.jpg'],
    ]);
    const daMeta = (await listar(Perfil.NUCLEO_PEDAGOGICO, `?metaId=${outraMetaId}`).expect(200))
      .body as FileBody[];
    expect(daMeta.map((f) => f.nomeArquivo)).toEqual(['foto.jpg']);
    const daPasta = (await listar(Perfil.NUCLEO_PEDAGOGICO, '?pasta=COMUNICACAO').expect(200))
      .body as FileBody[];
    expect(daPasta.map((f) => f.nomeArquivo)).toEqual(['cartaz.png']);
  });

  it('recusa tipo pelo conteudo, envio sem arquivo, data invalida e referencia de outro projeto', async () => {
    const tipo = await enviar(
      Perfil.NUCLEO_PEDAGOGICO,
      BASE,
      Buffer.from('GIF89a'),
      'falso.pdf',
    ).expect(415);
    expect((tipo.body as ErrorBody).code).toBe('INVALID_FILE_TYPE');
    const semArquivo = await enviar(Perfil.NUCLEO_PEDAGOGICO, BASE, null).expect(400);
    expect((semArquivo.body as ErrorBody).code).toBe('FILE_REQUIRED');
    const data = await enviar(Perfil.NUCLEO_PEDAGOGICO, {
      ...BASE,
      dataReferencia: '2026-02-31',
    }).expect(400);
    expect((data.body as ErrorBody).code).toBe('INVALID_REFERENCE_DATE');
    await enviar(Perfil.NUCLEO_PEDAGOGICO, { ...BASE, dataReferencia: '' }).expect(400);
    await enviar(Perfil.NUCLEO_PEDAGOGICO, { ...BASE, pasta: 'OUTRA' }).expect(400);
    const meta = await enviar(Perfil.NUCLEO_PEDAGOGICO, {
      ...BASE,
      metaIds: [metaDeOutroProjetoId],
    }).expect(400);
    expect((meta.body as ErrorBody).code).toBe('GOAL_NOT_IN_PROJECT');
    const outraAtividade = await enviar(Perfil.NUCLEO_PEDAGOGICO, {
      ...BASE,
      atividadeId: MISSING,
    }).expect(400);
    expect((outraAtividade.body as ErrorBody).code).toBe('ACTIVITY_NOT_IN_PROJECT');
    await enviar(Perfil.NUCLEO_PEDAGOGICO, BASE, PDF, 'a.pdf', MISSING).expect(404);
    expect(await prisma.arquivoProjeto.count()).toBe(0);
  });

  it('recusa arquivo acima de 20 MB', async () => {
    const grande = Buffer.concat([PDF, Buffer.alloc(20 * 1024 * 1024)]);
    await enviar(Perfil.NUCLEO_PEDAGOGICO, BASE, grande).expect(413);
    expect(await prisma.arquivoProjeto.count()).toBe(0);
  });

  it('fluxo de caixa so para o financeiro, a gestao e a administracao do sistema', async () => {
    const negado = await enviar(Perfil.NUCLEO_PEDAGOGICO, { ...BASE, pasta: 'FLUXO_CAIXA' }).expect(
      403,
    );
    expect((negado.body as ErrorBody).code).toBe('FOLDER_FORBIDDEN');
    const nota = (
      await enviar(Perfil.ADMINISTRATIVO_FINANCEIRO, {
        ...BASE,
        pasta: 'FLUXO_CAIXA',
        descricao: 'Nota fiscal',
      }).expect(201)
    ).body as FileBody;
    await enviar(Perfil.NUCLEO_PEDAGOGICO, BASE).expect(201);

    const doNucleo = (await listar(Perfil.NUCLEO_PEDAGOGICO).expect(200)).body as FileBody[];
    expect(doNucleo.map((f) => f.pasta)).toEqual(['EXECUCAO_TECNICA']);
    const daAdministracao = (await listar(Perfil.ADMINISTRACAO_SISTEMA).expect(200))
      .body as FileBody[];
    expect(daAdministracao.map((f) => f.pasta)).toEqual(['FLUXO_CAIXA']);
    const daGestao = (await listar(Perfil.PRESIDENCIA_GESTAO).expect(200)).body as FileBody[];
    expect(daGestao).toHaveLength(2);

    await server()
      .get(`/v1/project-files/${nota.id}/download`)
      .set('Authorization', auth(Perfil.NUCLEO_PEDAGOGICO))
      .expect(403);
    const baixado = await server()
      .get(`/v1/project-files/${nota.id}/download`)
      .set('Authorization', auth(Perfil.ADMINISTRACAO_SISTEMA))
      .expect(200);
    expect((baixado.body as FileBody).url).toBeTruthy();
    const remocao = (perfil: Perfil) =>
      server()
        .post(`/v1/project-files/${nota.id}/removal`)
        .set('Authorization', auth(perfil))
        .send({ justificativa: 'Nota enviada por engano' });
    const recusada = await remocao(Perfil.NUCLEO_PEDAGOGICO).expect(403);
    expect((recusada.body as ErrorBody).code).toBe('FOLDER_FORBIDDEN');
    await remocao(Perfil.CONCEDENTE_AUDITORIA).expect(403);
    expect(await prisma.arquivoProjeto.count({ where: { id: nota.id, removidoEm: null } })).toBe(1);
    await remocao(Perfil.ADMINISTRATIVO_FINANCEIRO).expect(200);
    await enviar(Perfil.ADMINISTRATIVO_FINANCEIRO, BASE).expect(403);
    await enviar(Perfil.CONCEDENTE_AUDITORIA, BASE).expect(403);
    await listar(Perfil.CONCEDENTE_AUDITORIA).expect(403);
    await enviar(Perfil.CAPTACAO, BASE).expect(403);
    await listar(Perfil.CAPTACAO).expect(403);
  });

  it('remove com justificativa na trilha; some da lista e da contagem da meta', async () => {
    const enviado = (
      await enviar(Perfil.NUCLEO_PEDAGOGICO, { ...BASE, metaIds: [metaId] }).expect(201)
    ).body as FileBody;
    const remover = (perfil: Perfil, body: object) =>
      server()
        .post(`/v1/project-files/${enviado.id}/removal`)
        .set('Authorization', auth(perfil))
        .send(body);

    await remover(Perfil.NUCLEO_PEDAGOGICO, {}).expect(400);
    await remover(Perfil.NUCLEO_PEDAGOGICO, { justificativa: '   ' }).expect(400);
    const negado = await remover(Perfil.ADMINISTRATIVO_FINANCEIRO, {
      justificativa: 'Arquivo enviado por engano',
    }).expect(403);
    expect((negado.body as ErrorBody).code).toBe('FOLDER_FORBIDDEN');
    await remover(Perfil.PRESIDENCIA_GESTAO, {
      justificativa: 'Arquivo enviado por engano',
    }).expect(200);

    expect((await listar(Perfil.NUCLEO_PEDAGOGICO).expect(200)).body).toEqual([]);
    const [meta] = (
      await server()
        .get(`/v1/projects/${projetoId}/goals`)
        .set('Authorization', auth(Perfil.PRESIDENCIA_GESTAO))
        .expect(200)
    ).body as { comprovacoes: number }[];
    expect(meta.comprovacoes).toBe(0);
    const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { acao: 'PROJECT_FILE_REMOVED', entidadeId: enviado.id },
    });
    expect(trilha).toMatchObject({
      usuarioId: ids[Perfil.PRESIDENCIA_GESTAO],
      depois: { removido: true, justificativa: 'Arquivo enviado por engano' },
    });
    const registro = await prisma.arquivoProjeto.findUniqueOrThrow({ where: { id: enviado.id } });
    expect(registro.remocaoJustificativa).toBe('Arquivo enviado por engano');
    await remover(Perfil.PRESIDENCIA_GESTAO, { justificativa: 'De novo' }).expect(404);
    await server()
      .get(`/v1/project-files/${enviado.id}/download`)
      .set('Authorization', auth(Perfil.PRESIDENCIA_GESTAO))
      .expect(404);
  });

  it('instrumento inativo nao recebe nem remove arquivos', async () => {
    const enviado = (await enviar(Perfil.NUCLEO_PEDAGOGICO, BASE).expect(201)).body as FileBody;
    await prisma.instrumento.update({ where: { id: instrumentoId }, data: { ativo: false } });

    const novo = await enviar(Perfil.NUCLEO_PEDAGOGICO, BASE).expect(409);
    expect((novo.body as ErrorBody).code).toBe('INSTRUMENT_INACTIVE');
    await server()
      .post(`/v1/project-files/${enviado.id}/removal`)
      .set('Authorization', auth(Perfil.NUCLEO_PEDAGOGICO))
      .send({ justificativa: 'Arquivo enviado por engano' })
      .expect(409);
    await listar(Perfil.NUCLEO_PEDAGOGICO).expect(200);
  });
});
