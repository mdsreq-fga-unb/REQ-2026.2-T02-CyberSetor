import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PasswordService } from '../src/accounts/password.service.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { EMAIL_SENDER, EmailDeliveryError, type EmailMessage } from '../src/email/email-sender.js';
import {
  ModalidadeAfericao,
  OrigemMeta,
  Perfil,
  SituacaoAvisoEmail,
  SituacaoMeta,
  TipoInstrumento,
} from '../src/generated/prisma/enums.js';
import { NoticesService } from '../src/notices/notices.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

vi.hoisted(() => {
  process.env.APP_WEB_URL = 'https://app.test/';
});

const PASSWORD = 'senha longa de quem testa';
const DAY = 24 * 60 * 60 * 1000;
const COORDENADORA = 'coordenadora@instituto.test';
const RESPONSAVEL = 'nucleo_pedagogico@instituto.test';
const SEGUNDA_GESTAO = 'gestao2@instituto.test';

function brasilia(offsetDays: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    new Date(Date.now() + offsetDays * DAY),
  );
}

function day(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

describe('Avisos de meta por e-mail (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let notices: NoticesService;
  const accepts = vi.fn<(email: string) => boolean>();
  const send = vi.fn<(message: EmailMessage) => Promise<{ messageId: string }>>();
  const tokens = {} as Record<Perfil, string>;
  const ids = {} as Record<string, string>;
  let instrumentoId: string;
  let projetoId: string;
  let requisitoId: string;
  let ordem = 0;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EMAIL_SENDER)
      .useValue({ accepts, send })
      .compile();
    app = moduleRef.createNestApplication();
    setupApp(app, { corsOrigin: '' });
    await app.init();
    prisma = app.get(PrismaService);
    notices = app.get(NoticesService);
    const passwords = app.get(PasswordService);

    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE aviso_email, aviso_meta, trilha_auditoria, sessao, relatorio_meta, relatorio, resultado_meta, meta_requisito, meta, projeto, requisito_instrumento, instrumento, usuario, pessoa, setor RESTART IDENTITY CASCADE',
    );

    const senhaHash = await passwords.hash(PASSWORD);
    const accounts: [string, Perfil][] = [
      [COORDENADORA, Perfil.PRESIDENCIA_GESTAO],
      [SEGUNDA_GESTAO, Perfil.PRESIDENCIA_GESTAO],
      [RESPONSAVEL, Perfil.NUCLEO_PEDAGOGICO],
    ];
    for (const [emailLogin, perfil] of accounts) {
      const pessoa = await prisma.pessoa.create({ data: { nome: emailLogin } });
      const usuario = await prisma.usuario.create({
        data: { pessoaId: pessoa.id, emailLogin, senhaHash, perfil, deveTrocarSenha: false },
      });
      ids[emailLogin] = usuario.id;
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .send({ email: emailLogin, senha: PASSWORD })
        .expect(200);
      if (emailLogin !== SEGUNDA_GESTAO) {
        tokens[perfil] = (res.body as { accessToken: string }).accessToken;
      }
    }
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE aviso_email, aviso_meta, trilha_auditoria, relatorio_meta, relatorio, resultado_meta, meta_requisito, meta, projeto, requisito_instrumento, instrumento RESTART IDENTITY CASCADE',
    );
    accepts.mockReset().mockReturnValue(true);
    send.mockReset().mockResolvedValue({ messageId: '<id@relay>' });
    ordem = 0;

    instrumentoId = (
      await prisma.instrumento.create({
        data: {
          tipo: TipoInstrumento.PARCERIA,
          orgaoConcedente: 'Secretaria de Cultura',
          numeroProcesso: '00150-00009999/2025-01',
          valorGlobal: '250000.00',
          dataCelebracao: day('2024-12-10'),
          vigenciaInicio: day('2025-01-01'),
          vigenciaFim: day('2030-12-31'),
        },
      })
    ).id;
    projetoId = (
      await prisma.projeto.create({
        data: {
          instrumentoId,
          coordenadorId: ids[COORDENADORA],
          codigo: 'P01',
          titulo: 'Oficinas Culturais',
          inicio: day('2025-01-01'),
          fim: day('2030-12-31'),
        },
      })
    ).id;
    requisitoId = (
      await prisma.requisitoInstrumento.create({
        data: { instrumentoId, referencia: 'Cláusula 3.1', descricao: 'Formação cultural' },
      })
    ).id;
  });

  afterAll(async () => {
    await app.close();
  });

  function goal(periodoFim: string | null, responsavelId: string | null = ids[RESPONSAVEL]) {
    ordem += 1;
    return prisma.meta.create({
      data: {
        projetoId,
        ordem,
        origem: OrigemMeta.INSTITUTO,
        objetivo: `Objetivo ${ordem}`,
        descricao: 'Descrição',
        periodoFim: periodoFim ? day(periodoFim) : null,
        responsavelId,
      },
    });
  }

  function destinatarios(): string[] {
    return send.mock.calls.map(([message]) => message.to).sort();
  }

  function registros() {
    return prisma.avisoEmail.findMany({ orderBy: { criadoEm: 'asc' } });
  }

  it('CA-02b.4: avisa o responsável e a coordenação uma vez, até 30 dias antes do prazo', async () => {
    await goal(brasilia(30));

    await notices.runDaily();
    await notices.runDaily();

    expect(destinatarios()).toEqual([COORDENADORA, RESPONSAVEL].sort());
    const [primeiro] = send.mock.calls[0];
    expect(primeiro.subject).toBe('1 aviso de meta');
    expect(primeiro.tag).toBe('RESUMO_METAS');
    expect(primeiro.html).toContain('Vencem em até 30 dias');
    expect(primeiro.html).not.toContain('Objetivo');
    expect(primeiro.html).toContain(
      `https://app.test/instrumentos/${instrumentoId}/projetos/${projetoId}#prazos`,
    );
    const rows = await registros();
    expect(rows).toHaveLength(2);
    expect(rows[0].situacao).toBe(SituacaoAvisoEmail.ENVIADO);
    expect(rows[0].messageId).toBe('<id@relay>');
  });

  it('várias metas viram um resumo por pessoa, e a meta nova sai só com ela', async () => {
    await goal(brasilia(3));
    await goal(brasilia(10));
    await goal(brasilia(-2));

    await notices.runDaily();

    expect(destinatarios()).toEqual([COORDENADORA, RESPONSAVEL].sort());
    const [resumo] = send.mock.calls[0];
    expect(resumo.subject).toBe('3 avisos de metas');
    expect(resumo.html).toContain('Vencidas');
    expect(resumo.html).toContain('P01, meta 1');
    expect(resumo.html).toContain('P01, meta 3');
    expect(await registros()).toHaveLength(6);

    send.mockClear();
    await goal(brasilia(4));
    await notices.runDaily();

    expect(send).toHaveBeenCalledTimes(2);
    const [novo] = send.mock.calls[0];
    expect(novo.subject).toBe('1 aviso de meta');
    expect(novo.html).toContain('P01, meta 4');
    expect(novo.html).not.toContain('P01, meta 1');
  });

  it('a etapa sai no resumo com o numero completo', async () => {
    const mae = await goal(null);
    await prisma.meta.create({
      data: {
        projetoId,
        metaPaiId: mae.id,
        ordem: 2,
        origem: OrigemMeta.INSTITUTO,
        objetivo: 'Ensaios',
        descricao: 'Ensaios',
        periodoFim: day(brasilia(3)),
        responsavelId: ids[RESPONSAVEL],
      },
    });

    await notices.runDaily();

    const [resumo] = send.mock.calls[0];
    expect(resumo.html).toContain('P01, meta 1.2');
    expect(resumo.html).not.toContain('P01, meta 2');
  });

  it('prazo novo gera aviso novo', async () => {
    const meta = await goal(brasilia(10));
    await notices.runDaily();
    send.mockClear();

    await prisma.meta.update({
      where: { id: meta.id },
      data: { periodoFim: day(brasilia(20)) },
    });
    await notices.runDaily();

    expect(destinatarios()).toEqual([COORDENADORA, RESPONSAVEL].sort());
  });

  it('não avisa prazo distante, meta concluída nem instrumento desativado', async () => {
    await goal(brasilia(31));
    const concluida = await goal(brasilia(5));
    await prisma.meta.update({
      where: { id: concluida.id },
      data: { situacao: SituacaoMeta.CONCLUIDA },
    });
    await notices.runDaily();
    expect(send).not.toHaveBeenCalled();

    await goal(brasilia(5));
    await prisma.instrumento.update({ where: { id: instrumentoId }, data: { ativo: false } });
    await notices.runDaily();
    expect(send).not.toHaveBeenCalled();
  });

  it('avisa meta vencida e não repete', async () => {
    await goal(brasilia(-1));

    await notices.runDaily();
    await notices.runDaily();

    expect(destinatarios()).toEqual([COORDENADORA, RESPONSAVEL].sort());
    expect(send.mock.calls[0][0].html).toContain('Vencidas');
  });

  it('meta sem responsável avisa a coordenação e a gestão, sem repetir a pessoa', async () => {
    await goal(null, null);

    await notices.runDaily();

    expect(destinatarios()).toEqual([COORDENADORA, SEGUNDA_GESTAO].sort());
    expect(send.mock.calls[0][0].html).toContain('Sem responsável');
  });

  it('conta inativa não recebe', async () => {
    await goal(brasilia(5));
    await prisma.usuario.update({ where: { id: ids[RESPONSAVEL] }, data: { ativo: false } });

    await notices.runDaily();
    await prisma.usuario.update({ where: { id: ids[RESPONSAVEL] }, data: { ativo: true } });

    expect(destinatarios()).toEqual([COORDENADORA]);
  });

  it('conta mudada para perfil sem acesso às metas não recebe', async () => {
    await goal(brasilia(5));
    const id = ids[RESPONSAVEL];
    await prisma.usuario.update({
      where: { id },
      data: { perfil: Perfil.CONCEDENTE_AUDITORIA },
    });

    await notices.runDaily();
    await prisma.usuario.update({ where: { id }, data: { perfil: Perfil.NUCLEO_PEDAGOGICO } });

    expect(destinatarios()).toEqual([COORDENADORA]);
  });

  it('falha definida fica registrada, não interrompe os demais e repete até 3 vezes', async () => {
    await goal(brasilia(5));
    send.mockRejectedValueOnce(new EmailDeliveryError('BREVO_429', false));

    await notices.runDaily();

    expect(send).toHaveBeenCalledTimes(2);
    const falha = (await registros()).find((row) => row.situacao === SituacaoAvisoEmail.FALHOU);
    expect(falha).toMatchObject({ erro: 'BREVO_429', tentativas: 1 });

    send.mockClear();
    send.mockRejectedValue(new EmailDeliveryError('BREVO_500', false));
    await notices.runDaily();
    await notices.runDaily();
    await notices.runDaily();

    expect(send).toHaveBeenCalledTimes(2);
    expect(await prisma.avisoEmail.findUnique({ where: { id: falha?.id } })).toMatchObject({
      situacao: SituacaoAvisoEmail.FALHOU,
      tentativas: 3,
    });
  });

  it('pendente de corrida interrompida volta na corrida seguinte, e o recente não', async () => {
    await goal(brasilia(5));
    await notices.runDaily();
    const [primeiro] = await registros();
    expect(primeiro).toBeDefined();
    // Simula a queda no meio do envio: ficou pendente, sem resultado registrado.
    await prisma.avisoEmail.updateMany({ data: { situacao: SituacaoAvisoEmail.PENDENTE } });

    send.mockClear();
    await notices.runDaily();
    expect(send).not.toHaveBeenCalled();

    await prisma.$executeRawUnsafe(
      `UPDATE aviso_email SET atualizado_em = now() - interval '2 hours'`,
    );
    await notices.runDaily();
    expect(send).toHaveBeenCalledTimes(2);
    expect((await registros()).map((row) => [row.situacao, row.tentativas])).toEqual([
      [SituacaoAvisoEmail.ENVIADO, 2],
      [SituacaoAvisoEmail.ENVIADO, 2],
    ]);
  });

  it('timeout fica incerto e não reenvia', async () => {
    await goal(brasilia(5));
    send.mockRejectedValue(new EmailDeliveryError('BREVO_TIMEOUT', true));

    await notices.runDaily();
    send.mockClear();
    await notices.runDaily();

    expect(send).not.toHaveBeenCalled();
    expect((await registros()).map((row) => row.situacao)).toEqual([
      SituacaoAvisoEmail.INCERTO,
      SituacaoAvisoEmail.INCERTO,
    ]);
  });

  it('destinatário fora da lista não chama o provedor', async () => {
    await goal(brasilia(5));
    accepts.mockReturnValue(false);

    await notices.runDaily();

    expect(send).not.toHaveBeenCalled();
    expect((await registros()).map((row) => row.situacao)).toEqual([
      SituacaoAvisoEmail.BLOQUEADO,
      SituacaoAvisoEmail.BLOQUEADO,
    ]);
  });

  describe('aviso adicional na meta (RN-03)', () => {
    function as(perfil: Perfil) {
      const server = request(app.getHttpServer());
      const auth = `Bearer ${tokens[perfil]}`;
      return {
        get: (path: string) => server.get(path).set('Authorization', auth),
        post: (path: string, body: object) =>
          server.post(path).set('Authorization', auth).send(body),
        delete: (path: string) => server.delete(path).set('Authorization', auth),
      };
    }

    it('a gestão registra e remove, com trilha; outros perfis só leem', async () => {
      const meta = await goal(brasilia(60));
      const body = { dataAviso: brasilia(5), mensagem: 'Conferir a lista antes do fechamento.' };

      await as(Perfil.NUCLEO_PEDAGOGICO).post(`/v1/goals/${meta.id}/notices`, body).expect(403);
      const criado = await as(Perfil.PRESIDENCIA_GESTAO)
        .post(`/v1/goals/${meta.id}/notices`, body)
        .expect(201);
      const { id } = criado.body as { id: string };

      const lista = await as(Perfil.NUCLEO_PEDAGOGICO)
        .get(`/v1/goals/${meta.id}/notices`)
        .expect(200);
      expect(lista.body).toMatchObject([{ id, ...body, criadoPor: COORDENADORA }]);

      await as(Perfil.NUCLEO_PEDAGOGICO).delete(`/v1/goals/${meta.id}/notices/${id}`).expect(403);
      await as(Perfil.PRESIDENCIA_GESTAO).delete(`/v1/goals/${meta.id}/notices/${id}`).expect(204);

      const trilha = await prisma.trilhaAuditoria.findMany({
        where: { entidade: 'aviso_meta', entidadeId: id },
        orderBy: { criadoEm: 'asc' },
      });
      expect(trilha.map((row) => row.acao)).toEqual(['GOAL_NOTICE_CREATED', 'GOAL_NOTICE_REMOVED']);
    });

    it('recusa aviso em meta concluída, que nunca seria enviado', async () => {
      const meta = await goal(brasilia(60));
      await prisma.meta.update({ where: { id: meta.id }, data: { situacao: 'CONCLUIDA' } });

      const res = await as(Perfil.PRESIDENCIA_GESTAO)
        .post(`/v1/goals/${meta.id}/notices`, { dataAviso: brasilia(5), mensagem: 'Aviso' })
        .expect(409);
      expect((res.body as { code: string }).code).toBe('GOAL_CONCLUDED');
      expect(await prisma.avisoMeta.count({ where: { metaId: meta.id } })).toBe(0);
    });

    it('recusa data passada e mensagem vazia', async () => {
      const meta = await goal(brasilia(60));

      const passada = await as(Perfil.PRESIDENCIA_GESTAO)
        .post(`/v1/goals/${meta.id}/notices`, { dataAviso: brasilia(-1), mensagem: 'Aviso' })
        .expect(400);
      expect((passada.body as { code: string }).code).toBe('PAST_NOTICE_DATE');
      await as(Perfil.PRESIDENCIA_GESTAO)
        .post(`/v1/goals/${meta.id}/notices`, { dataAviso: brasilia(1), mensagem: '   ' })
        .expect(400);
    });

    it('envia na data, uma vez, e o aviso enviado não pode ser removido', async () => {
      const meta = await goal(brasilia(60));
      const criado = await as(Perfil.PRESIDENCIA_GESTAO)
        .post(`/v1/goals/${meta.id}/notices`, { dataAviso: brasilia(1), mensagem: 'Revisar <já>' })
        .expect(201);
      const { id } = criado.body as { id: string };

      await notices.runDaily();
      expect(send).not.toHaveBeenCalled();

      const amanha = new Date(Date.now() + DAY);
      await notices.runDaily(amanha);
      await notices.runDaily(amanha);

      expect(destinatarios()).toEqual([COORDENADORA, RESPONSAVEL].sort());
      const [mensagem] = send.mock.calls[0];
      expect(mensagem.tag).toBe('RESUMO_METAS');
      expect(mensagem.subject).toBe('1 aviso de meta');
      expect(mensagem.text).toContain('Revisar <já>');
      expect(mensagem.html).toContain('Revisar &lt;já&gt;');

      await prisma.avisoMeta.update({
        where: { id },
        data: { dataAviso: day(brasilia(0)) },
      });
      const recusado = await as(Perfil.PRESIDENCIA_GESTAO)
        .delete(`/v1/goals/${meta.id}/notices/${id}`)
        .expect(409);
      expect((recusado.body as { code: string }).code).toBe('NOTICE_ALREADY_DUE');
    });
  });

  describe('trava do relatório (CA-05a.2)', () => {
    async function blockedGoal(): Promise<string> {
      const res = await request(app.getHttpServer())
        .post(`/v1/projects/${projetoId}/goals`)
        .set('Authorization', `Bearer ${tokens[Perfil.PRESIDENCIA_GESTAO]}`)
        .send({
          origem: OrigemMeta.EDITAL,
          objetivo: 'Formar jovens',
          descricao: 'Realizar oficinas',
          requisitoIds: [requisitoId],
          indicador: 'Participantes',
          modalidadeAfericao: ModalidadeAfericao.QUANTITATIVA,
          parametroPlanejado: '100',
          unidade: 'participantes',
          periodoInicio: '2025-01-10',
          periodoFim: '2025-06-30',
          frequenciaApuracao: 'Semestral',
          formaComprovacao: 'Lista de presença',
          responsavelId: ids[RESPONSAVEL],
        })
        .expect(201);
      return (res.body as { id: string }).id;
    }

    function finalize() {
      return request(app.getHttpServer())
        .post(`/v1/projects/${projetoId}/reports/finalize`)
        .set('Authorization', `Bearer ${tokens[Perfil.PRESIDENCIA_GESTAO]}`)
        .send({ from: '2025-01-01', to: '2025-06-30' })
        .expect(422);
    }

    it('a trava aponta a etapa pelo numero completo', async () => {
      const mae = await goal(null);
      await prisma.meta.create({
        data: {
          projetoId,
          metaPaiId: mae.id,
          ordem: 2,
          origem: OrigemMeta.EDITAL,
          objetivo: 'Ensaios',
          descricao: 'Ensaios abertos',
          indicador: 'Ensaios',
          modalidadeAfericao: ModalidadeAfericao.QUANTITATIVA,
          parametroPlanejado: '4',
          unidade: 'ensaios',
          periodoInicio: day('2025-01-10'),
          periodoFim: day('2025-06-30'),
          formaComprovacao: 'Lista de presença',
          responsavelId: ids[RESPONSAVEL],
        },
      });

      const res = await finalize();

      expect(
        (res.body as { details: { pendencias: { numero: string }[] } }).details.pendencias.map(
          ({ numero }) => numero,
        ),
      ).toEqual(['1.2']);
      await vi.waitFor(() => {
        expect(send).toHaveBeenCalledTimes(1);
      });
      expect(send.mock.calls[0][0].text).toContain('Meta 1.2: sem resultado registrado');
    });

    it('notifica a coordenação e a gestão uma vez por dia, menos quem tentou, sem mudar a recusa', async () => {
      await blockedGoal();

      const res = await finalize();
      expect((res.body as { code: string }).code).toBe('REPORT_FINALIZATION_BLOCKED');
      await vi.waitFor(() => {
        expect(send).toHaveBeenCalledTimes(1);
      });
      await finalize();
      await new Promise((resolve) => setTimeout(resolve, 200));

      expect(destinatarios()).toEqual([SEGUNDA_GESTAO]);
      const [mensagem] = send.mock.calls[0];
      expect(mensagem.tag).toBe('TRAVA_RELATORIO');
      expect(mensagem.subject).toBe('Relatório do P01 bloqueado');
      expect(mensagem.text).not.toContain('Realizar oficinas');
      expect(mensagem.text).toContain('sem resultado registrado');
      expect(mensagem.text).toContain('01/01/2025 a 30/06/2025');
      expect(mensagem.text).toContain(`/projetos/${projetoId}#relatorios`);
    });

    it('notifica na tentativa de retificação bloqueada por resultado alterado sem justificativa, respeitando o limite diário (CA-05a.2, CA-05a.3)', async () => {
      const metaId = await blockedGoal();

      await request(app.getHttpServer())
        .post(`/v1/goals/${metaId}/results`)
        .set('Authorization', `Bearer ${tokens[Perfil.PRESIDENCIA_GESTAO]}`)
        .send({
          dataReferencia: '2025-06-15',
          descricao: '50 participantes apurados inicialmente.',
          valorAlcancado: 50,
        })
        .expect(201);

      const emitido = await request(app.getHttpServer())
        .post(`/v1/projects/${projetoId}/reports/finalize`)
        .set('Authorization', `Bearer ${tokens[Perfil.PRESIDENCIA_GESTAO]}`)
        .send({
          from: '2025-01-01',
          to: '2025-06-30',
          justificativas: [{ metaId, texto: 'Chuva intensa na quinzena inicial.' }],
        })
        .expect(201);
      const reportId = (emitido.body as { id: string }).id;

      await request(app.getHttpServer())
        .post(`/v1/goals/${metaId}/results`)
        .set('Authorization', `Bearer ${tokens[Perfil.PRESIDENCIA_GESTAO]}`)
        .send({
          dataReferencia: '2025-06-28',
          descricao: '75 participantes após conferência de listas.',
          valorAlcancado: 75,
        })
        .expect(201);

      const rectifyBlocked = () =>
        request(app.getHttpServer())
          .post(`/v1/projects/${projetoId}/reports/${reportId}/rectify`)
          .set('Authorization', `Bearer ${tokens[Perfil.PRESIDENCIA_GESTAO]}`)
          .send({ motivo: 'Conferência de listas sem atualizar justificativa.' })
          .expect(422);

      const res = await rectifyBlocked();
      expect((res.body as { code: string }).code).toBe('REPORT_FINALIZATION_BLOCKED');
      await vi.waitFor(() => {
        expect(send).toHaveBeenCalledTimes(1);
      });

      await rectifyBlocked();
      await new Promise((resolve) => setTimeout(resolve, 200));
      expect(send).toHaveBeenCalledTimes(1);

      expect(destinatarios()).toEqual([SEGUNDA_GESTAO]);
      const [mensagem] = send.mock.calls[0];
      expect(mensagem.tag).toBe('TRAVA_RELATORIO');
      expect(mensagem.subject).toBe('Relatório do P01 bloqueado');
      expect(mensagem.text).not.toContain('Realizar oficinas');
      expect(mensagem.text).not.toContain('Conferência de listas');
      expect(mensagem.text).toContain('sem justificativa');
      expect(mensagem.text).toContain('01/01/2025 a 30/06/2025');
      expect(mensagem.text).toContain(`/projetos/${projetoId}#relatorios`);
    });

    it('com o provedor fora, a recusa segue a mesma e a falha fica registrada', async () => {
      await blockedGoal();
      send.mockRejectedValue(new EmailDeliveryError('BREVO_503', false));

      await finalize();

      await vi.waitFor(async () => {
        expect((await registros()).map((row) => row.situacao)).toEqual([SituacaoAvisoEmail.FALHOU]);
      });
    });
  });
});
