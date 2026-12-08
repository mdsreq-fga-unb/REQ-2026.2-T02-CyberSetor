import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { EMAIL_SENDER, type EmailMessage } from '../src/email/email-sender.js';
import {
  OrigemMeta,
  Perfil,
  SituacaoAvisoEmail,
  TipoAvisoEmail,
  TipoInstrumento,
} from '../src/generated/prisma/enums.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

vi.hoisted(() => {
  process.env.APP_WEB_URL = 'https://app.test/';
});

const PASSWORD = 'senha longa de quem testa';
const MISSING = '00000000-0000-4000-8000-000000000000';

type Conta = 'gestao' | 'responsavel' | 'colegaDaEquipe' | 'outraEquipe' | 'semEquipe';

interface GoalBody {
  id: string;
  versao: number;
  setor: { id: string; nome: string } | null;
}

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('Encaminhar meta (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const accepts = vi.fn<(email: string) => boolean>();
  const send = vi.fn<(message: EmailMessage) => Promise<{ messageId: string }>>();
  const tokens = {} as Record<Conta | Perfil, string>;
  const ids = {} as Record<Conta, string>;
  let pedagogico: string;
  let comunicacao: string;
  let inativa: string;
  let instrumentoId: string;
  let projetoId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EMAIL_SENDER)
      .useValue({ accepts, send })
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app, { corsOrigin: '' });
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE aviso_email, trilha_auditoria, sessao, instrumento, usuario, pessoa, setor RESTART IDENTITY CASCADE',
    );
    pedagogico = (await prisma.setor.create({ data: { nome: 'Pedagógico' } })).id;
    comunicacao = (await prisma.setor.create({ data: { nome: 'Comunicação' } })).id;
    inativa = (await prisma.setor.create({ data: { nome: 'Antiga', ativo: false } })).id;

    const senhaHash = await app.get(PasswordService).hash(PASSWORD);
    const login = async (emailLogin: string, perfil: Perfil, setorId: string | null) => {
      const pessoa = await prisma.pessoa.create({ data: { nome: emailLogin, setorId } });
      const usuario = await prisma.usuario.create({
        data: { pessoaId: pessoa.id, emailLogin, senhaHash, perfil, deveTrocarSenha: false },
      });
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: emailLogin, senha: PASSWORD })
        .expect(200);
      return { id: usuario.id, token: (res.body as { accessToken: string }).accessToken };
    };
    const contas: [Conta, Perfil, string | null][] = [
      ['gestao', Perfil.PRESIDENCIA_GESTAO, null],
      ['responsavel', Perfil.NUCLEO_PEDAGOGICO, pedagogico],
      ['colegaDaEquipe', Perfil.ADMINISTRATIVO_FINANCEIRO, pedagogico],
      ['outraEquipe', Perfil.NUCLEO_PEDAGOGICO, comunicacao],
      ['semEquipe', Perfil.ADMINISTRATIVO_FINANCEIRO, null],
    ];
    for (const [conta, perfil, setorId] of contas) {
      const { id, token } = await login(`${conta.toLowerCase()}@instituto.test`, perfil, setorId);
      ids[conta] = id;
      tokens[conta] = token;
    }
    for (const perfil of [
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
      Perfil.CAPTACAO,
    ]) {
      tokens[perfil] = (await login(`${perfil.toLowerCase()}@instituto.test`, perfil, null)).token;
    }
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE aviso_email, trilha_auditoria, meta, projeto, instrumento RESTART IDENTITY CASCADE',
    );
    accepts.mockReset().mockReturnValue(true);
    send.mockReset().mockResolvedValue({ messageId: '<id@relay>' });
    instrumentoId = (
      await prisma.instrumento.create({
        data: {
          tipo: TipoInstrumento.PARCERIA,
          orgaoConcedente: 'Secretaria de Cultura',
          numeroProcesso: '00150-00009999/2025-01',
          valorGlobal: '250000.00',
          dataCelebracao: day('2025-12-10'),
          vigenciaInicio: day('2026-01-01'),
          vigenciaFim: day('2027-12-31'),
        },
      })
    ).id;
    projetoId = (
      await prisma.projeto.create({
        data: {
          instrumentoId,
          coordenadorId: ids.gestao,
          codigo: 'P01',
          titulo: 'Escola Carnavalesca',
          inicio: day('2026-01-01'),
          fim: day('2027-12-31'),
        },
      })
    ).id;
  });

  afterAll(async () => {
    await app.close();
  });

  async function goal(
    setorId: string | null = pedagogico,
    responsavelId: string | null = ids.responsavel,
  ): Promise<string> {
    const row = await prisma.meta.create({
      data: {
        projetoId,
        ordem: 1,
        origem: OrigemMeta.PROJETO,
        objetivo: 'Formar mestres-salas e porta-bandeiras',
        descricao: 'Oficinas semanais',
        setorId,
        responsavelId,
      },
    });
    return row.id;
  }

  function forward(conta: Conta | Perfil, id: string, body: object) {
    return request(app.getHttpServer())
      .post(`/v1/goals/${id}/forward`)
      .set('Authorization', `Bearer ${tokens[conta]}`)
      .send(body);
  }

  it('a gestao encaminha, a trilha guarda antes e depois e o responsavel recebe o aviso', async () => {
    const id = await goal();

    const res = await forward('gestao', id, { setorId: comunicacao, versao: 1 }).expect(200);

    expect(res.body as GoalBody).toMatchObject({
      id,
      versao: 2,
      setor: { id: comunicacao, nome: 'Comunicação' },
    });
    const trilha = await prisma.trilhaAuditoria.findFirstOrThrow({
      where: { acao: 'GOAL_FORWARDED', entidadeId: id },
    });
    expect(trilha).toMatchObject({
      usuarioId: ids.gestao,
      antes: { setorId: pedagogico },
      depois: { setorId: comunicacao },
    });
    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledTimes(1);
    });
    const [mensagem] = send.mock.calls[0];
    expect(mensagem).toMatchObject({
      to: 'responsavel@instituto.test',
      tag: TipoAvisoEmail.ENCAMINHAMENTO,
      subject: 'Meta 1 do P01 encaminhada',
    });
    expect(mensagem.text).toContain('passou para a equipe Comunicação');
    expect(mensagem.text).toContain(`/projetos/${projetoId}#metas`);
    expect(mensagem.text).not.toContain('Oficinas semanais');
    await vi.waitFor(async () => {
      expect(
        await prisma.avisoEmail.findMany({ select: { tipo: true, situacao: true, metaId: true } }),
      ).toEqual([
        { tipo: TipoAvisoEmail.ENCAMINHAMENTO, situacao: SituacaoAvisoEmail.ENVIADO, metaId: id },
      ]);
    });
  });

  it('a equipe que esta com a meta encaminha; quem encaminha nao recebe o proprio aviso', async () => {
    const id = await goal();

    await forward('colegaDaEquipe', id, { setorId: comunicacao, versao: 1 }).expect(200);
    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledTimes(1);
    });

    send.mockClear();
    const devolvida = await goal(comunicacao, ids.outraEquipe);
    await forward('outraEquipe', devolvida, { setorId: pedagogico, versao: 1 }).expect(200);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(send).not.toHaveBeenCalled();
  });

  it('meta sem responsavel muda de equipe sem aviso', async () => {
    const id = await goal(pedagogico, null);

    await forward('gestao', id, { setorId: comunicacao, versao: 1 }).expect(200);
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(send).not.toHaveBeenCalled();
    expect(await prisma.avisoEmail.count()).toBe(0);
  });

  it('outra equipe ou quem nao tem equipe nao encaminha, e a recusa vai para a trilha', async () => {
    const id = await goal();
    const semEquipe = await goal(null);

    for (const [conta, meta] of [
      ['outraEquipe', id],
      ['semEquipe', id],
      ['responsavel', semEquipe],
    ] as const) {
      const res = await forward(conta, meta, { setorId: comunicacao, versao: 1 }).expect(403);
      expect((res.body as { code: string }).code).toBe('NOT_GOAL_TEAM');
    }
    expect(
      await prisma.trilhaAuditoria.count({
        where: { acao: 'ACCESS_DENIED', entidade: 'meta', entidadeId: id },
      }),
    ).toBe(2);
    expect((await prisma.meta.findUniqueOrThrow({ where: { id } })).setorId).toBe(pedagogico);
  });

  it('recusa os perfis sem acesso as metas', async () => {
    const id = await goal();

    for (const perfil of [
      Perfil.CONCEDENTE_AUDITORIA,
      Perfil.ADMINISTRACAO_SISTEMA,
      Perfil.CAPTACAO,
    ]) {
      await forward(perfil, id, { setorId: comunicacao, versao: 1 }).expect(403);
    }
  });

  it('versao antiga, equipe inativa, corpo invalido e meta inexistente', async () => {
    const id = await goal();

    const antiga = await forward('gestao', id, { setorId: comunicacao, versao: 3 }).expect(409);
    expect((antiga.body as { code: string }).code).toBe('VERSION_CONFLICT');
    const inativaRes = await forward('gestao', id, { setorId: inativa, versao: 1 }).expect(400);
    expect((inativaRes.body as { code: string }).code).toBe('INVALID_SECTOR');
    await forward('gestao', id, { setorId: 'equipe', versao: 1 }).expect(400);
    await forward('gestao', id, { setorId: comunicacao }).expect(400);
    await forward('gestao', MISSING, { setorId: comunicacao, versao: 1 }).expect(404);

    expect(await prisma.trilhaAuditoria.count({ where: { acao: 'GOAL_FORWARDED' } })).toBe(0);
  });

  it('encaminhar para a mesma equipe nao muda nada, e outra equipe muda', async () => {
    const mesma = await goal();
    const outra = await goal();

    const res = await forward('gestao', mesma, { setorId: pedagogico, versao: 1 }).expect(200);
    await forward('gestao', outra, { setorId: comunicacao, versao: 1 }).expect(200);
    await vi.waitFor(() => {
      expect(send).toHaveBeenCalledTimes(1);
    });

    expect((res.body as GoalBody).versao).toBe(1);
    expect(
      (await prisma.trilhaAuditoria.findMany({ where: { acao: 'GOAL_FORWARDED' } })).map(
        ({ entidadeId }) => entidadeId,
      ),
    ).toEqual([outra]);
    expect(send.mock.calls[0][0]).toMatchObject({
      to: 'responsavel@instituto.test',
      subject: 'Meta 1 do P01 encaminhada',
    });
    expect(
      (await prisma.avisoEmail.findMany({ select: { metaId: true } })).map(({ metaId }) => metaId),
    ).toEqual([outra]);
  });

  it('instrumento inativo nao aceita encaminhamento', async () => {
    const id = await goal();
    await prisma.instrumento.update({ where: { id: instrumentoId }, data: { ativo: false } });

    const res = await forward('gestao', id, { setorId: comunicacao, versao: 1 }).expect(409);

    expect((res.body as { code: string }).code).toBe('INSTRUMENT_INACTIVE');
  });
});
