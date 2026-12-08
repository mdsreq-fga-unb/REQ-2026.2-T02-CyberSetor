import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import {
  CampoDuplicidade,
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

interface OverviewBody {
  comprovacoesFaltando: {
    metaId: string;
    metaOrdem: number;
    numero: string;
    metaObjetivo: string;
    atividadeId: string;
    atividadeTitulo: string;
    atividadeData: string;
  }[];
  inscricoesAguardando: {
    atividadeId: string;
    atividadeTitulo: string;
    atividadeData: string;
    aguardando: number;
    vagas: number | null;
    confirmadas: number;
  }[];
}

const day = (offset: number) => addDays(todayInBrasilia(), offset);
const date = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const COMPLETE = {
  indicador: 'Participantes com frequência mínima',
  formaComprovacao: 'Lista de presença',
  periodoInicio: date(day(-60)),
  periodoFim: date(day(60)),
};

describe('Visao geral do projeto (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  const ids = {} as Record<Perfil, string>;
  let projetoId: string;
  let modalidadeId: string;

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
      'TRUNCATE TABLE trilha_auditoria, inscricao, participante, configuracao_inscricao, arquivo_projeto_meta, arquivo_projeto, atividade_meta, atividade, modalidade, meta_requisito, meta, projeto, requisito_instrumento, instrumento RESTART IDENTITY CASCADE',
    );
    const instrumento = await prisma.instrumento.create({
      data: {
        tipo: TipoInstrumento.EMENDA,
        orgaoConcedente: 'Secretaria de Cultura',
        numeroProcesso: '00150-00001234/2026-11',
        valorGlobal: '150000.00',
        dataCelebracao: date(day(-200)),
        vigenciaInicio: date(day(-180)),
        vigenciaFim: date(day(180)),
      },
    });
    projetoId = (
      await prisma.projeto.create({
        data: {
          instrumentoId: instrumento.id,
          coordenadorId: ids[Perfil.NUCLEO_PEDAGOGICO],
          codigo: 'P01',
          titulo: 'Oficinas no Setor Comercial Sul',
          inicio: date(day(-120)),
          fim: date(day(120)),
        },
      })
    ).id;
    modalidadeId = (await prisma.modalidade.create({ data: { nome: 'Oficina' } })).id;
  });

  afterAll(async () => {
    await app.close();
  });

  const overview = (perfil: Perfil, id = projetoId) =>
    request(app.getHttpServer())
      .get(`/v1/projects/${id}/overview`)
      .set('Authorization', `Bearer ${tokens[perfil]}`);

  async function goal(ordem: number, data: Record<string, unknown> = COMPLETE): Promise<string> {
    const row = await prisma.meta.create({
      data: {
        projetoId,
        ordem,
        origem: OrigemMeta.PROJETO,
        objetivo: `Objetivo ${ordem}`,
        descricao: `Meta ${ordem}`,
        ...data,
      },
    });
    return row.id;
  }

  async function activity(titulo: string, offset: number, metaIds: string[] = []) {
    const row = await prisma.atividade.create({
      data: {
        projetoId,
        modalidadeId,
        responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
        titulo,
        data: date(day(offset)),
        local: 'Setor Comercial Sul',
        metas: { create: metaIds.map((metaId) => ({ metaId })) },
      },
    });
    return row.id;
  }

  async function evidence(metaId: string, offset: number, removido = false): Promise<void> {
    const n = await prisma.arquivoProjeto.count();
    await prisma.arquivoProjeto.create({
      data: {
        projetoId,
        pasta: PastaArquivo.EXECUCAO_TECNICA,
        dataReferencia: date(day(offset)),
        descricao: 'Lista de presença',
        chave: `arquivos/teste-${n}.pdf`,
        nomeArquivo: 'lista.pdf',
        tipoConteudo: 'application/pdf',
        tamanho: 10,
        sha256: 'a'.repeat(64),
        enviadoPorId: ids[Perfil.NUCLEO_PEDAGOGICO],
        removidoEm: removido ? new Date() : null,
        removidoPorId: removido ? ids[Perfil.NUCLEO_PEDAGOGICO] : null,
        metas: { create: [{ metaId }] },
      },
    });
  }

  async function registrations(atividadeId: string, situacoes: SituacaoInscricao[]) {
    await prisma.configuracaoInscricao.create({
      data: {
        atividadeId,
        vagas: 10,
        campoDuplicidade: CampoDuplicidade.EMAIL,
        codigoPublico: `cod-${atividadeId.slice(0, 8)}`,
      },
    });
    for (const [i, situacao] of situacoes.entries()) {
      const participante = await prisma.participante.create({
        data: {
          nome: `Participante ${i}`,
          telefone: '61999990000',
          dataNascimento: date('2008-03-14'),
        },
      });
      await prisma.inscricao.create({
        data: {
          atividadeId,
          participanteId: participante.id,
          situacao,
          chaveDuplicidade: `p${i}@exemplo.test`,
          versaoAviso: 'v1',
          avisoApresentadoEm: new Date(),
          autorizaComunicados: false,
          autorizaImagem: false,
        },
      });
    }
  }

  it('aponta a falta de comprovacao pela atividade realizada mais recente', async () => {
    const semArquivo = await goal(1);
    const comArquivoDoDia = await goal(2);
    const comArquivoAntigo = await goal(3);
    await activity('Oficina antiga', -20, [semArquivo, comArquivoDoDia, comArquivoAntigo]);
    const recente = await activity('Oficina recente', -5, [
      semArquivo,
      comArquivoDoDia,
      comArquivoAntigo,
    ]);
    await activity('Oficina futura', 5, [semArquivo]);
    const mae = await goal(4, {});
    const etapa = await goal(2, { ...COMPLETE, metaPaiId: mae });
    await activity('Oficina da etapa', -5, [etapa]);
    await evidence(comArquivoDoDia, -5);
    await evidence(comArquivoAntigo, -20);
    await evidence(comArquivoAntigo, -1, true);

    const res = await overview(Perfil.PRESIDENCIA_GESTAO).expect(200);
    const body = res.body as OverviewBody;

    expect(body.comprovacoesFaltando).toEqual([
      {
        metaId: semArquivo,
        metaOrdem: 1,
        numero: '1',
        metaObjetivo: 'Objetivo 1',
        atividadeId: recente,
        atividadeTitulo: 'Oficina recente',
        atividadeData: day(-5),
      },
      expect.objectContaining({ metaId: etapa, metaOrdem: 2, numero: '4.2' }),
      expect.objectContaining({ metaId: comArquivoAntigo, atividadeId: recente, numero: '3' }),
    ]);
  });

  it('deixa de fora meta concluida, em rascunho e sem atividade realizada', async () => {
    const concluida = await goal(1, { ...COMPLETE, situacao: SituacaoMeta.CONCLUIDA });
    const rascunho = await goal(2, {});
    const soFutura = await goal(3);
    const pendente = await goal(4);
    const mae = await goal(5, {});
    const etapaDaMae = await goal(1, { ...COMPLETE, metaPaiId: mae });
    await activity('Oficina realizada', -3, [concluida, rascunho, pendente, mae]);
    await activity('Oficina futura', 3, [soFutura]);
    await evidence(etapaDaMae, -3);

    const res = await overview(Perfil.NUCLEO_PEDAGOGICO).expect(200);

    expect((res.body as OverviewBody).comprovacoesFaltando.map(({ metaId }) => metaId)).toEqual([
      pendente,
    ]);
  });

  it('lista as atividades com inscricao aguardando confirmacao, com as contagens', async () => {
    const aguardando = await activity('Oficina com fila', 7);
    const semFila = await activity('Oficina sem fila', 8);
    await activity('Oficina sem inscricao', 9);
    await registrations(aguardando, [
      SituacaoInscricao.LISTA_ESPERA,
      SituacaoInscricao.LISTA_ESPERA,
      SituacaoInscricao.CONFIRMADA,
      SituacaoInscricao.CANCELADA,
    ]);
    await registrations(semFila, [SituacaoInscricao.CONFIRMADA]);

    const res = await overview(Perfil.ADMINISTRATIVO_FINANCEIRO).expect(200);

    expect((res.body as OverviewBody).inscricoesAguardando).toEqual([
      {
        atividadeId: aguardando,
        atividadeTitulo: 'Oficina com fila',
        atividadeData: day(7),
        aguardando: 2,
        vagas: 10,
        confirmadas: 1,
      },
    ]);
  });

  it('recusa os perfis que nao leem o projeto e responde 404 ao projeto inexistente', async () => {
    for (const perfil of [
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
      Perfil.CAPTACAO,
    ]) {
      await overview(perfil).expect(403);
    }
    await overview(Perfil.PRESIDENCIA_GESTAO, MISSING).expect(404);
  });
});
