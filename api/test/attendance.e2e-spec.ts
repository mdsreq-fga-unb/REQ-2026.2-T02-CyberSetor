import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { Perfil, SituacaoInscricao, TipoInstrumento } from '../src/generated/prisma/enums.js';
import { addDays, todayInBrasilia } from '../src/goals/goal-deadline.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const PASSWORD = 'senha longa de quem testa';
const MISSING = '00000000-0000-4000-8000-000000000000';

interface AttendanceBody {
  presentes: number;
  ausentes: number;
  nomesVisiveis: boolean;
  registros: {
    id: string;
    inscricaoId: string | null;
    nome: string | null;
    semInscricao: boolean;
    presente: boolean;
    marcadoEm: string;
    extemporanea: boolean;
    justificativa: string | null;
    registradoPor: { id: string; nome: string };
  }[];
}

// 23h50 em Brasilia: o pior caso para quem marca "minutos atras" no dia da atividade.
const NOW = new Date('2026-12-04T02:50:00.000Z');

const date = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();

describe('Chamada da atividade (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const tokens = {} as Record<Perfil, string>;
  const ids = {} as Record<Perfil, string>;
  let hoje: string;
  let ontem: string;
  let amanha: string;
  let ana: string;
  let bia: string;
  let cancelada: string;
  let deOutra: string;

  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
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
    const modalidade = await prisma.modalidade.create({ data: { nome: 'Oficina contínua' } });
    const atividade = async (titulo: string, dia: string) =>
      (
        await prisma.atividade.create({
          data: {
            projetoId: projeto.id,
            modalidadeId: modalidade.id,
            responsavelId: ids[Perfil.NUCLEO_PEDAGOGICO],
            titulo,
            data: date(dia),
            local: 'Setor Comercial Sul',
          },
        })
      ).id;
    hoje = await atividade('Ensaio de bateria', today);
    ontem = await atividade('Ensaio de canto', addDays(today, -1));
    amanha = await atividade('Ensaio geral', addDays(today, 1));

    const inscreve = async (
      nome: string,
      atividadeId: string,
      situacao: SituacaoInscricao = SituacaoInscricao.CONFIRMADA,
    ) => {
      const participante = await prisma.participante.create({
        data: { nome, telefone: '61999998888', dataNascimento: date('1995-04-10') },
      });
      return (
        await prisma.inscricao.create({
          data: {
            atividadeId,
            participanteId: participante.id,
            situacao,
            chaveDuplicidade: `${nome}@exemplo.test`,
            versaoAviso: 'v1',
            avisoApresentadoEm: new Date(),
            autorizaComunicados: false,
            autorizaImagem: false,
          },
        })
      ).id;
    };
    ana = await inscreve('Ana Souza', hoje);
    bia = await inscreve('Bia Lima', hoje);
    cancelada = await inscreve('Caio Reis', hoje, SituacaoInscricao.CANCELADA);
    deOutra = await inscreve('Duda Alves', ontem);
  });

  afterAll(async () => {
    vi.useRealTimers();
    await app.close();
  });

  const server = () => request(app.getHttpServer());
  const as = (perfil: Perfil = Perfil.NUCLEO_PEDAGOGICO) => ({
    get: (atividadeId: string) =>
      server()
        .get(`/v1/activities/${atividadeId}/attendance`)
        .set('Authorization', `Bearer ${tokens[perfil]}`),
    put: (atividadeId: string, body: object) =>
      server()
        .put(`/v1/activities/${atividadeId}/attendance`)
        .set('Authorization', `Bearer ${tokens[perfil]}`)
        .send(body),
  });

  it('salva a chamada do dia com inscritos e quem veio sem inscrição', async () => {
    const lote = {
      registros: [
        { id: randomUUID(), inscricaoId: ana, presente: true, marcadoEm: minutesAgo(10) },
        { id: randomUUID(), inscricaoId: bia, presente: false, marcadoEm: minutesAgo(10) },
        { id: randomUUID(), nomeAvulso: 'Rui Prado', presente: true, marcadoEm: minutesAgo(9) },
      ],
    };
    const res = await as().put(hoje, lote).expect(200);
    const body = res.body as AttendanceBody;
    expect(body).toMatchObject({ presentes: 2, ausentes: 1, nomesVisiveis: true });
    expect(
      body.registros.map(({ nome, semInscricao, presente, extemporanea }) => [
        nome,
        semInscricao,
        presente,
        extemporanea,
      ]),
    ).toEqual([
      ['Ana Souza', false, true, false],
      ['Bia Lima', false, false, false],
      ['Rui Prado', true, true, false],
    ]);
    expect(body.registros[0].registradoPor).toEqual({
      id: ids[Perfil.NUCLEO_PEDAGOGICO],
      nome: `Pessoa ${Perfil.NUCLEO_PEDAGOGICO}`,
    });

    const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { acao: 'ATTENDANCE_RECORDED', entidadeId: hoje },
    });
    expect(trilha.depois).toEqual({
      criadas: 3,
      atualizadas: 0,
      ignoradas: 0,
      extemporaneas: 0,
      justificada: false,
    });
    expect(JSON.stringify(trilha.depois)).not.toContain('Rui');
  });

  it('o mesmo lote reenviado não duplica, e duas chamadas guardadas viram uma por pessoa', async () => {
    const primeiraId = randomUUID();
    const lote = {
      registros: [
        { id: primeiraId, inscricaoId: ana, presente: false, marcadoEm: minutesAgo(30) },
        { id: randomUUID(), nomeAvulso: 'Rui Prado', presente: true, marcadoEm: minutesAgo(30) },
      ],
    };
    await as().put(hoje, lote).expect(200);
    await as().put(hoje, lote).expect(200);
    expect(await prisma.presenca.count({ where: { atividadeId: hoje } })).toBe(2);
    expect(await prisma.trilhaAuditoria.count({ where: { acao: 'ATTENDANCE_RECORDED' } })).toBe(1);

    const outroAparelho = {
      registros: [
        { id: randomUUID(), inscricaoId: ana, presente: true, marcadoEm: minutesAgo(5) },
        { id: randomUUID(), inscricaoId: bia, presente: true, marcadoEm: minutesAgo(5) },
      ],
    };
    const res = await as(Perfil.PRESIDENCIA_GESTAO).put(hoje, outroAparelho).expect(200);
    const body = res.body as AttendanceBody;
    expect(await prisma.presenca.count({ where: { atividadeId: hoje } })).toBe(3);
    const anaRow = body.registros.find((registro) => registro.inscricaoId === ana)!;
    expect(anaRow).toMatchObject({ id: primeiraId, presente: true });
    expect(anaRow.registradoPor.id).toBe(ids[Perfil.PRESIDENCIA_GESTAO]);

    const antiga = {
      registros: [
        { id: randomUUID(), inscricaoId: ana, presente: false, marcadoEm: minutesAgo(20) },
      ],
    };
    const depois = (await as().put(hoje, antiga).expect(200)).body as AttendanceBody;
    expect(depois.registros.find((registro) => registro.inscricaoId === ana)?.presente).toBe(true);
    expect(depois.presentes).toBe(3);
  });

  it('lançamento depois do dia exige justificativa e fica marcado', async () => {
    const lote = {
      registros: [
        { id: randomUUID(), inscricaoId: deOutra, presente: true, marcadoEm: minutesAgo(1) },
      ],
    };
    const recusado = await as().put(ontem, lote).expect(400);
    expect((recusado.body as { code: string }).code).toBe('JUSTIFICATION_REQUIRED');
    expect(await prisma.presenca.count()).toBe(0);

    const res = await as()
      .put(ontem, { ...lote, justificativa: 'Lista em papel passada a limpo no dia seguinte.' })
      .expect(200);
    expect((res.body as AttendanceBody).registros[0]).toMatchObject({
      extemporanea: true,
      justificativa: 'Lista em papel passada a limpo no dia seguinte.',
    });
  });

  it('recusa marcação sem pessoa, de outra atividade, cancelada, futura ou antes do dia', async () => {
    const um = (registro: object) => ({
      registros: [{ id: randomUUID(), presente: true, marcadoEm: minutesAgo(1), ...registro }],
    });
    const codigo = async (atividadeId: string, body: object) =>
      ((await as().put(atividadeId, body).expect(400)).body as { code: string }).code;

    expect(await codigo(hoje, um({}))).toBe('ATTENDANCE_PERSON_REQUIRED');
    expect(await codigo(hoje, um({ inscricaoId: ana, nomeAvulso: 'Ana' }))).toBe(
      'ATTENDANCE_PERSON_REQUIRED',
    );
    expect(await codigo(hoje, um({ inscricaoId: deOutra }))).toBe('INVALID_REGISTRATION');
    expect(await codigo(hoje, um({ inscricaoId: cancelada }))).toBe('INVALID_REGISTRATION');
    expect(
      await codigo(hoje, um({ inscricaoId: ana, marcadoEm: new Date(Date.now() + 3_600_000) })),
    ).toBe('MARKED_IN_FUTURE');
    expect(await codigo(amanha, um({ nomeAvulso: 'Rui Prado' }))).toBe('MARKED_BEFORE_ACTIVITY');
    await as().put(hoje, { registros: [] }).expect(400);
    await as()
      .put(hoje, um({ inscricaoId: ana, marcadoEm: 'ontem' }))
      .expect(400);
    await as()
      .put(hoje, um({ id: 'abc', inscricaoId: ana }))
      .expect(400);
    expect(await prisma.presenca.count()).toBe(0);
  });

  it('o reenvio depois do cancelamento de um inscrito mantém o que já estava gravado e grava o novo', async () => {
    const lote = [
      { id: randomUUID(), inscricaoId: ana, presente: true, marcadoEm: minutesAgo(30) },
      { id: randomUUID(), inscricaoId: bia, presente: true, marcadoEm: minutesAgo(30) },
      { id: randomUUID(), nomeAvulso: 'Rui Prado', presente: true, marcadoEm: minutesAgo(30) },
    ];
    await as().put(hoje, { registros: lote }).expect(200);
    await prisma.inscricao.update({
      where: { id: ana },
      data: { situacao: SituacaoInscricao.CANCELADA },
    });
    const novo = {
      id: randomUUID(),
      nomeAvulso: 'Lia Costa',
      presente: true,
      marcadoEm: minutesAgo(5),
    };

    const res = await as()
      .put(hoje, { registros: [...lote, novo] })
      .expect(200);

    expect((res.body as AttendanceBody).registros.map(({ nome }) => nome).sort()).toEqual([
      'Ana Souza',
      'Bia Lima',
      'Lia Costa',
      'Rui Prado',
    ]);
    expect(await prisma.presenca.count({ where: { atividadeId: hoje } })).toBe(4);
    const nova = { id: randomUUID(), inscricaoId: ana, presente: false, marcadoEm: minutesAgo(1) };
    const recusa = await as()
      .put(hoje, { registros: [nova] })
      .expect(400);
    expect((recusa.body as { code: string }).code).toBe('INVALID_REGISTRATION');
  });

  it('o mesmo id de aparelho enviado ao mesmo tempo para duas atividades dá conflito, não erro do servidor', async () => {
    const ids = Array.from({ length: 6 }, () => randomUUID());
    const envios = ids.flatMap((id) => [
      as().put(hoje, {
        registros: [{ id, nomeAvulso: 'Rui Prado', presente: true, marcadoEm: minutesAgo(1) }],
      }),
      as().put(ontem, {
        registros: [{ id, nomeAvulso: 'Rui Prado', presente: true, marcadoEm: minutesAgo(1) }],
        justificativa: 'Passada a limpo depois.',
      }),
    ]);

    const respostas = await Promise.all(envios);

    for (const [i] of ids.entries()) {
      const par = [respostas[i * 2].status, respostas[i * 2 + 1].status].sort();
      expect(par).toEqual([200, 409]);
    }
    expect(await prisma.presenca.count()).toBe(ids.length);
  });

  it('id do aparelho já usado em outra atividade ou para outra pessoa é conflito', async () => {
    const id = randomUUID();
    await as()
      .put(hoje, {
        registros: [{ id, inscricaoId: ana, presente: true, marcadoEm: minutesAgo(5) }],
      })
      .expect(200);
    const outraPessoa = await as()
      .put(hoje, {
        registros: [{ id, inscricaoId: bia, presente: true, marcadoEm: minutesAgo(1) }],
      })
      .expect(409);
    expect((outraPessoa.body as { code: string }).code).toBe('ATTENDANCE_ID_CONFLICT');
    const outraAtividade = await as()
      .put(ontem, {
        registros: [{ id, inscricaoId: deOutra, presente: true, marcadoEm: minutesAgo(1) }],
        justificativa: 'Passada a limpo depois.',
      })
      .expect(409);
    expect((outraAtividade.body as { code: string }).code).toBe('ATTENDANCE_ID_CONFLICT');
  });

  it('perfis: Pedagógico e Gestão registram; o financeiro vê só os totais', async () => {
    await as()
      .put(hoje, {
        registros: [
          { id: randomUUID(), inscricaoId: ana, presente: true, marcadoEm: minutesAgo(2) },
        ],
      })
      .expect(200);

    const financeiro = (await as(Perfil.ADMINISTRATIVO_FINANCEIRO).get(hoje).expect(200))
      .body as AttendanceBody;
    expect(financeiro).toMatchObject({ presentes: 1, ausentes: 0, nomesVisiveis: false });
    expect(financeiro.registros).toEqual([]);

    const lote = {
      registros: [{ id: randomUUID(), inscricaoId: bia, presente: true, marcadoEm: minutesAgo(1) }],
    };
    for (const perfil of [
      Perfil.ADMINISTRATIVO_FINANCEIRO,
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
      Perfil.CAPTACAO,
    ]) {
      await as(perfil).put(hoje, lote).expect(403);
    }
    for (const perfil of [
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
      Perfil.CAPTACAO,
    ]) {
      await as(perfil).get(hoje).expect(403);
    }
    await as().get(MISSING).expect(404);
    await as().put(MISSING, lote).expect(404);

    await prisma.instrumento.updateMany({ data: { ativo: false } });
    const inativo = await as().put(hoje, lote).expect(409);
    expect((inativo.body as { code: string }).code).toBe('INSTRUMENT_INACTIVE');
  });

  it('a tabela de perfis decide quem vê os nomes na chamada', async () => {
    await as()
      .put(hoje, {
        registros: [
          { id: randomUUID(), inscricaoId: ana, presente: true, marcadoEm: minutesAgo(2) },
        ],
      })
      .expect(200);
    await server()
      .put('/v1/visibility')
      .set('Authorization', `Bearer ${tokens[Perfil.PRESIDENCIA_GESTAO]}`)
      .send({
        alteracoes: [
          { perfil: Perfil.NUCLEO_PEDAGOGICO, item: 'NOMES_PESSOAS', permitido: false },
          { perfil: Perfil.ADMINISTRATIVO_FINANCEIRO, item: 'NOMES_PESSOAS', permitido: true },
        ],
      })
      .expect(200);

    const pedagogico = (await as().get(hoje).expect(200)).body as AttendanceBody;
    expect(pedagogico).toMatchObject({ nomesVisiveis: false, registros: [], presentes: 1 });
    const financeiro = (await as(Perfil.ADMINISTRATIVO_FINANCEIRO).get(hoje).expect(200))
      .body as AttendanceBody;
    expect(financeiro.registros.map(({ nome }) => nome)).toEqual(['Ana Souza']);
  });
});
