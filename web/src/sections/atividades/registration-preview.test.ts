import type { Activity } from '@/types/atividades';
import type { Registration } from '@/types/inscricoes';
import type { Pergunta } from '@/types/perguntas';
import { NOTICE_PLACEHOLDER, previewFormOf } from './registration-preview';

const ACTIVITY = {
  id: 'atividade-1',
  titulo: 'Oficina de serigrafia',
  data: '2026-12-10',
  horaInicio: '09:00',
  horaFim: '12:00',
  cargaHorariaMinutos: 180,
  local: 'Setor Comercial Sul',
} as Activity;

const SAVED = { aberta: false, camposMinimos: ['NOME'] } as Registration;

describe('previa da pagina publica', () => {
  it('usa o que esta sendo digitado e o aviso ja publicado', () => {
    const form = previewFormOf(
      ACTIVITY,
      {
        aberta: true,
        camposAdicionais: ['CPF'],
        termoCompromisso: '  Chegar no horário. ',
        apresentacao: 'Traga uma camiseta.',
        prazoInscricao: '2026-12-05',
        prazoHora: '18:00',
        contatoWhatsapp: '61999998888',
      },
      SAVED,
      { versao: 'v1', texto: 'O Instituto usa os dados para a inscrição.' },
    );

    expect(form).toEqual({
      atividade: {
        titulo: 'Oficina de serigrafia',
        data: '2026-12-10',
        horaInicio: '09:00',
        horaFim: '12:00',
        cargaHorariaMinutos: 180,
        local: 'Setor Comercial Sul',
      },
      aberta: true,
      camposMinimos: ['NOME'],
      camposAdicionais: ['CPF'],
      aviso: { versao: 'v1', texto: 'O Instituto usa os dados para a inscrição.' },
      termo: { versao: '', texto: 'Chegar no horário.' },
      apresentacao: 'Traga uma camiseta.',
      prazoInscricao: '2026-12-05',
      prazoHora: '18:00',
      contatoWhatsapp: '61999998888',
      perguntas: [],
    });
  });

  it('mostra so as perguntas ativas, na ordem da equipe', () => {
    const question = (id: string, ordem: number, ativa: boolean): Pergunta => ({
      id,
      atividadeId: ACTIVITY.id,
      versao: 1,
      ordem,
      tipo: 'ESCOLHA_UNICA',
      texto: `Pergunta ${id}`,
      finalidade: 'Para montar a turma',
      obrigatoria: true,
      opcoes: ['Sim', 'Não'],
      ativa,
      congelada: false,
    });
    const form = previewFormOf(ACTIVITY, { camposAdicionais: [] }, SAVED, undefined, [
      question('b', 2, true),
      question('c', 3, false),
      question('a', 1, true),
    ]);

    expect(form.perguntas).toEqual([
      {
        id: 'a',
        tipo: 'ESCOLHA_UNICA',
        texto: 'Pergunta a',
        finalidade: 'Para montar a turma',
        obrigatoria: true,
        opcoes: ['Sim', 'Não'],
      },
      expect.objectContaining({ id: 'b' }),
    ]);
  });

  it('antes de abrir, a pagina aparece aberta e com o aviso de exemplo', () => {
    const form = previewFormOf(ACTIVITY, { aberta: false, camposAdicionais: [] }, null, undefined);
    expect(form.aberta).toBe(true);
    expect(form.aviso.texto).toBe(NOTICE_PLACEHOLDER);
    expect(form.termo).toBeNull();
  });

  it('ignora data, hora e telefone ainda incompletos', () => {
    const form = previewFormOf(
      ACTIVITY,
      { prazoInscricao: '0002-12-05', prazoHora: '18:00', contatoWhatsapp: '6199' },
      SAVED,
      undefined,
    );
    expect(form.prazoInscricao).toBeNull();
    expect(form.prazoHora).toBeNull();
    expect(form.contatoWhatsapp).toBeNull();
    expect(form.aberta).toBe(false);
  });
});
