import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { CheckList } from './check-list';
import { DefinitionList } from './definition-list';
import { DetailLayout, DetailPanel } from './detail-panel';
import { Steps } from './steps';

function wide(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('DefinitionList', () => {
  it('mostra rotulo e valor, e "nao informado" no valor ausente', () => {
    render(
      <DefinitionList
        items={[
          { label: 'Indicador', value: 'Participantes' },
          { label: 'Período', value: null },
          { label: 'Planejado', value: '' },
        ]}
      />,
    );
    const terms = screen.getAllByRole('term').map((term) => term.textContent);
    const values = screen.getAllByRole('definition').map((value) => value.textContent);
    expect(terms).toEqual(['Indicador', 'Período', 'Planejado']);
    expect(values).toEqual(['Participantes', 'não informado', 'não informado']);
  });
});

describe('CheckList', () => {
  it('marca cada item como atendido ou pendente, com nota e contagem', () => {
    render(
      <CheckList
        label="Meios"
        showCount
        items={[
          { id: 'a', label: 'Lista de presença', done: true },
          { id: 'b', label: 'Fotos', done: false, missing: true, note: 'falta: nada chegou' },
        ]}
      />,
    );
    const [first, second] = within(screen.getByRole('list', { name: 'Meios' })).getAllByRole(
      'listitem',
    );
    expect(first).toHaveTextContent('Lista de presença (atendido)');
    expect(second).toHaveTextContent('Fotos (pendente)falta: nada chegou');
    expect(screen.getByText('1 de 2')).toBeInTheDocument();
  });
});

describe('Steps', () => {
  it('destaca o primeiro passo nao feito e so ele mostra a acao', () => {
    render(
      <Steps
        label="Primeiros passos"
        steps={[
          { id: '1', title: 'Dados', done: true, action: <button>Ir 1</button> },
          { id: '2', title: 'Metas', done: false, action: <button>Ir 2</button> },
          { id: '3', title: 'Atividades', done: false, action: <button>Ir 3</button> },
        ]}
      />,
    );
    const [done, next, later] = screen.getAllByRole('listitem');
    expect(done).toHaveTextContent('Dados (feito)');
    expect(next).toHaveAttribute('aria-current', 'step');
    expect(next).toHaveTextContent('Metas (próximo passo)');
    expect(later).not.toHaveAttribute('aria-current');
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Ir 2']);
  });
});

describe('DetailPanel', () => {
  function renderPanel(onClose = vi.fn()) {
    render(
      <DetailLayout
        panel={
          <DetailPanel open label="Meta 2" title="Divulgar as apresentações" onClose={onClose}>
            <p>Conteúdo da meta</p>
          </DetailPanel>
        }
      >
        <p>Lista</p>
      </DetailLayout>,
    );
    return onClose;
  }

  it('a partir de 1100 px fica ao lado da lista, com o titulo em foco e "Fechar"', () => {
    wide(true);
    const onClose = renderPanel();

    const panel = screen.getByRole('complementary', { name: 'Divulgar as apresentações' });
    expect(screen.getByText('Lista')).toBeInTheDocument();
    expect(within(panel).getByText('Conteúdo da meta')).toBeInTheDocument();
    expect(within(panel).getByRole('heading', { level: 2 })).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button', { name: 'Fechar' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('a partir de 1100 px, fechar ou Esc devolvem o foco a quem abriu o painel', () => {
    wide(true);
    function Page() {
      const [open, setOpen] = useState(false);
      return (
        <DetailLayout
          panel={
            open && (
              <DetailPanel open label="Meta 2" title="Divulgar" onClose={() => setOpen(false)}>
                <button type="button">Ação da meta</button>
              </DetailPanel>
            )
          }
        >
          <button type="button" onClick={() => setOpen(true)}>
            Abrir a meta 2
          </button>
        </DetailLayout>
      );
    }
    render(<Page />);
    const opener = screen.getByRole('button', { name: 'Abrir a meta 2' });

    opener.focus();
    fireEvent.click(opener);
    const panel = screen.getByRole('complementary', { name: 'Divulgar' });
    expect(within(panel).getByRole('heading', { level: 2 })).toHaveFocus();
    within(panel).getByRole('button', { name: 'Fechar' }).focus();
    fireEvent.click(within(panel).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();

    fireEvent.click(opener);
    const again = screen.getByRole('complementary', { name: 'Divulgar' });
    within(again).getByRole('button', { name: 'Ação da meta' }).focus();
    fireEvent.keyDown(within(again).getByRole('button', { name: 'Ação da meta' }), {
      key: 'Escape',
    });
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('abaixo de 1100 px ocupa a tela, com "Voltar"', async () => {
    wide(false);
    const onClose = renderPanel();

    const dialog = await screen.findByRole('dialog', { name: 'Divulgar as apresentações' });
    expect(within(dialog).getByText('Meta 2')).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Voltar' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('fechado nao mostra nada', () => {
    wide(true);
    render(
      <DetailPanel open={false} label="Meta 2" title="Meta" onClose={vi.fn()}>
        <p>Conteúdo</p>
      </DetailPanel>,
    );
    expect(screen.queryByText('Conteúdo')).not.toBeInTheDocument();
  });
});
