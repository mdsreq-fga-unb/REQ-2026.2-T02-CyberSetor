import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { Participant } from '@/types/participantes';
import { ParticipantDialog } from './participant-dialog';

const DAVI: Participant = {
  id: '00000000-0000-4000-8000-000000000704',
  versao: 1,
  nome: 'Davi Rocha',
  nomePreferencia: null,
  telefone: '61988110004',
  dataNascimento: '2011-08-21',
  idade: 15,
  email: 'davi.rocha@exemplo.test',
  cpf: '44455566619',
  bairroRegiao: 'Asa Norte',
  escolaridade: null,
  anonimizadoEm: null,
  inscricoes: [
    {
      id: 'i1',
      situacao: 'LISTA_ESPERA',
      inscritoEm: '2026-12-04T14:13:00.000Z',
      autorizaComunicados: true,
      autorizaImagem: true,
      termoAceitoEm: null,
      comunicadosRevogacao: null,
      imagemRevogacao: { pedidoEm: '2026-12-04', canal: 'TELEFONE' },
      responsavelNome: 'Marta Rocha',
      responsavelTelefone: '61988110014',
      atividade: { id: 'a1', titulo: 'Oficina de percussão', data: '2026-12-11' },
      projetoId: 'p1',
      instrumentoId: 'n1',
    },
  ],
};

function renderRecord() {
  return render(
    <ParticipantDialog
      open
      participant={DAVI}
      loading={false}
      failed={false}
      onClose={() => {}}
      onCorrect={() => {}}
      onRevoke={() => {}}
      onErase={() => {}}
    />,
  );
}

// O axe mede o contraste depois do teste; com o diálogo ainda surgindo, as cores saem apagadas.
async function settled(dialog: Element) {
  await Promise.all(dialog.getAnimations({ subtree: true }).map((animation) => animation.finished));
}

function columns(list: Element) {
  return getComputedStyle(list).gridTemplateColumns.split(' ').length;
}

describe('ficha do participante', () => {
  it('no celular, uma coluna e tudo dentro do dialogo', async () => {
    await page.viewport(360, 800);
    const screen = await renderRecord();

    const dialog = screen.getByRole('dialog', { name: 'Davi Rocha' });
    await expect.element(dialog).toBeVisible();
    const box = dialog.element();
    await settled(box);
    expect(columns(box.querySelector('dl')!)).toBe(1);
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
    const waiting = screen.getByText('Na lista de espera').element().getBoundingClientRect();
    expect(waiting.right).toBeLessThanOrEqual(box.getBoundingClientRect().right);
  });

  it('no computador, os dados seguem em tres colunas', async () => {
    await page.viewport(1280, 800);
    const screen = await renderRecord();

    const dialog = screen.getByRole('dialog', { name: 'Davi Rocha' });
    await expect.element(dialog).toBeVisible();
    await settled(dialog.element());
    expect(columns(dialog.element().querySelector('dl')!)).toBe(3);
    expect(dialog.element().scrollWidth).toBeLessThanOrEqual(dialog.element().clientWidth);
  });
});
