import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Pergunta } from '@/types/perguntas';
import { QuestionBuilder, validateDraft } from './question-builder';

function question(overrides: Partial<Pergunta> = {}): Pergunta {
  return {
    id: 'q1',
    atividadeId: 'a1',
    versao: 1,
    ordem: 1,
    tipo: 'ESCOLHA_UNICA',
    texto: 'Você já tocou algum instrumento?',
    finalidade: 'Para montar a turma por nível',
    obrigatoria: true,
    opcoes: ['Nunca toquei', 'Já toquei'],
    ativa: true,
    congelada: false,
    ...overrides,
  };
}

function setup(questions: Pergunta[], editable = true) {
  const handlers = {
    onCreate: vi.fn(async () => undefined as string | void),
    onUpdate: vi.fn(async () => undefined as string | void),
    onToggle: vi.fn(async () => undefined as string | void),
    onRemove: vi.fn(async () => undefined as string | void),
    onMove: vi.fn(async () => undefined as string | void),
  };
  render(<QuestionBuilder questions={questions} editable={editable} {...handlers} />);
  return handlers;
}

describe('perguntas proprias da inscricao', () => {
  afterEach(cleanup);

  it('sem perguntas, mostra o vazio e a contagem', () => {
    setup([]);
    expect(screen.getByText('Nenhuma pergunta própria ainda')).toBeInTheDocument();
    expect(screen.getByText('0 de 10 perguntas ativas')).toBeInTheDocument();
  });

  it('inclui pergunta de escolha com finalidade, opcoes e obrigatoria', async () => {
    const { onCreate } = setup([]);

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar pergunta' }));
    const form = screen.getByRole('form', { name: 'Nova pergunta' });
    fireEvent.change(within(form).getByLabelText('Tipo'), { target: { value: 'MULTIPLA' } });
    fireEvent.change(within(form).getByLabelText('Pergunta'), {
      target: { value: 'Quais dias você pode vir?' },
    });
    fireEvent.change(within(form).getByLabelText('Para que serve esta pergunta'), {
      target: { value: 'Para montar a agenda' },
    });
    fireEvent.change(within(form).getByLabelText('Opção 1'), { target: { value: 'Sábado' } });
    fireEvent.change(within(form).getByLabelText('Opção 2'), { target: { value: 'Domingo' } });
    fireEvent.click(within(form).getByRole('switch', { name: 'Obrigatória' }));
    fireEvent.click(within(form).getByRole('button', { name: 'Incluir pergunta' }));

    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith({
        tipo: 'MULTIPLA',
        texto: 'Quais dias você pode vir?',
        finalidade: 'Para montar a agenda',
        obrigatoria: true,
        opcoes: ['Sábado', 'Domingo'],
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('form', { name: 'Nova pergunta' })).not.toBeInTheDocument(),
    );
  });

  it('recusa sem finalidade, com opcao repetida, e mostra o erro do servidor', async () => {
    const { onCreate } = setup([]);
    onCreate.mockResolvedValueOnce('A pergunta pede dado sensível.');

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar pergunta' }));
    const form = screen.getByRole('form', { name: 'Nova pergunta' });
    fireEvent.change(within(form).getByLabelText('Tipo'), { target: { value: 'ESCOLHA_UNICA' } });
    fireEvent.change(within(form).getByLabelText('Pergunta'), { target: { value: 'Camiseta?' } });
    fireEvent.change(within(form).getByLabelText('Opção 1'), { target: { value: 'P' } });
    fireEvent.change(within(form).getByLabelText('Opção 2'), { target: { value: 'p ' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Incluir pergunta' }));

    expect(await within(form).findByText('Diga para que serve a pergunta.')).toBeInTheDocument();
    expect(within(form).getByText('As opções não podem se repetir.')).toBeInTheDocument();
    expect(within(form).getByLabelText('Para que serve esta pergunta')).toHaveAccessibleDescription(
      /Aparece para quem responde. Diga para que serve a pergunta./,
    );
    expect(onCreate).not.toHaveBeenCalled();

    fireEvent.change(within(form).getByLabelText('Para que serve esta pergunta'), {
      target: { value: 'Para a camiseta da turma' },
    });
    fireEvent.change(within(form).getByLabelText('Opção 2'), { target: { value: 'M' } });
    fireEvent.click(within(form).getByRole('button', { name: 'Incluir pergunta' }));

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'A pergunta pede dado sensível.',
    );
  });

  it('pergunta congelada so desativa, e subir e descer respeitam as pontas', async () => {
    const frozen = question({ congelada: true });
    const free = question({
      id: 'q2',
      ordem: 2,
      texto: 'Tamanho da camiseta',
      tipo: 'TEXTO_CURTO',
      opcoes: [],
    });
    const { onToggle, onMove } = setup([frozen, free]);

    expect(screen.queryByRole('button', { name: 'Editar a pergunta 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remover a pergunta 1' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subir a pergunta 1' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Descer a pergunta 2' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Subir a pergunta 1' }));
    expect(onMove).not.toHaveBeenCalled();
    expect(screen.getByText(/só pode ser desativada/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Desativar a pergunta 1' }));
    expect(onToggle).toHaveBeenCalledWith(frozen);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Descer a pergunta 1' })).toHaveAttribute(
        'aria-disabled',
        'false',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Descer a pergunta 1' }));
    expect(onMove).toHaveBeenCalledWith(frozen, 1);
  });

  it('a pergunta livre remove e edita com os dados atuais', async () => {
    const free = question({ texto: 'Tamanho da camiseta', tipo: 'TEXTO_CURTO', opcoes: [] });
    const { onUpdate, onRemove } = setup([free]);

    fireEvent.click(screen.getByRole('button', { name: 'Remover a pergunta 1' }));
    expect(onRemove).toHaveBeenCalledWith(free);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Editar a pergunta 1' })).toBeEnabled(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Editar a pergunta 1' }));
    const form = await screen.findByRole('form', { name: 'Editar pergunta' });
    expect(within(form).getByLabelText('Pergunta')).toHaveValue('Tamanho da camiseta');
    fireEvent.change(within(form).getByLabelText('Pergunta'), {
      target: { value: 'Qual o tamanho da camiseta?' },
    });
    fireEvent.click(within(form).getByRole('button', { name: 'Salvar pergunta' }));

    await waitFor(() =>
      expect(onUpdate).toHaveBeenCalledWith(
        free,
        expect.objectContaining({ texto: 'Qual o tamanho da camiseta?', opcoes: [] }),
      ),
    );
  });

  it('com 10 ativas, nao inclui outra; sem edicao, nao mostra acoes', () => {
    const many = Array.from({ length: 10 }, (_, i) =>
      question({ id: `q${i}`, ordem: i + 1, texto: `Pergunta ${i}` }),
    );
    setup(many);
    expect(screen.queryByRole('button', { name: 'Adicionar pergunta' })).not.toBeInTheDocument();
    expect(screen.getByText(/Limite de 10 perguntas ativas/)).toBeInTheDocument();
    cleanup();

    setup([question()], false);
    expect(screen.queryByRole('button', { name: /pergunta/ })).not.toBeInTheDocument();
  });

  it('o botao usado segue com o foco durante a gravacao, e o foco vai a contagem quando a pergunta sai', async () => {
    let finish: () => void = () => {};
    const handlers = {
      onCreate: vi.fn(async () => undefined as string | void),
      onUpdate: vi.fn(async () => undefined as string | void),
      onToggle: vi.fn(async () => undefined as string | void),
      onMove: vi.fn(async () => undefined as string | void),
      onRemove: vi.fn(() => new Promise<string | void>((resolve) => (finish = resolve))),
    };
    const first = question({ id: 'q1', tipo: 'TEXTO_CURTO', opcoes: [], texto: 'Pergunta um' });
    const second = question({ id: 'q2', tipo: 'TEXTO_CURTO', opcoes: [], texto: 'Pergunta dois' });
    const { rerender } = render(
      <QuestionBuilder questions={[first, second]} editable {...handlers} />,
    );

    const remove = screen.getByRole('button', { name: 'Remover a pergunta 2' });
    remove.focus();
    fireEvent.click(remove);
    expect(remove).toHaveAttribute('aria-disabled', 'true');
    expect(remove).toBeEnabled();
    expect(remove).toHaveFocus();
    fireEvent.click(remove);
    expect(handlers.onRemove).toHaveBeenCalledOnce();

    rerender(<QuestionBuilder questions={[first]} editable {...handlers} />);
    await act(async () => finish());
    await waitFor(() => expect(screen.getByText('1 de 10 perguntas ativas')).toHaveFocus());
  });

  it('a pergunta que sai da lista depois da gravacao leva o foco a contagem', async () => {
    const handlers = {
      onCreate: vi.fn(async () => undefined as string | void),
      onUpdate: vi.fn(async () => undefined as string | void),
      onToggle: vi.fn(async () => undefined as string | void),
      onMove: vi.fn(async () => undefined as string | void),
      onRemove: vi.fn(async () => undefined as string | void),
    };
    const first = question({ id: 'q1', tipo: 'TEXTO_CURTO', opcoes: [], texto: 'Pergunta um' });
    const second = question({ id: 'q2', tipo: 'TEXTO_CURTO', opcoes: [], texto: 'Pergunta dois' });
    const { rerender } = render(
      <QuestionBuilder questions={[first, second]} editable {...handlers} />,
    );

    const remove = screen.getByRole('button', { name: 'Remover a pergunta 2' });
    remove.focus();
    fireEvent.click(remove);
    await waitFor(() => expect(remove).toHaveAttribute('aria-disabled', 'false'));
    expect(remove).toHaveFocus();

    rerender(<QuestionBuilder questions={[first]} editable {...handlers} />);
    await waitFor(() => expect(screen.getByText('1 de 10 perguntas ativas')).toHaveFocus());
  });

  it('abrir o formulario leva o foco ao tipo, e fechar devolve ao botao que o abriu', async () => {
    setup([question()]);

    const edit = screen.getByRole('button', { name: 'Editar a pergunta 1' });
    edit.focus();
    fireEvent.click(edit);
    await waitFor(() => expect(screen.getByLabelText('Tipo')).toHaveFocus());
    fireEvent.click(
      within(screen.getByRole('form', { name: 'Editar pergunta' })).getByRole('button', {
        name: 'Cancelar',
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Editar a pergunta 1' })).toHaveFocus(),
    );

    const add = screen.getByRole('button', { name: 'Adicionar pergunta' });
    add.focus();
    fireEvent.click(add);
    await waitFor(() => expect(screen.getByLabelText('Tipo')).toHaveFocus());
    fireEvent.click(
      within(screen.getByRole('form', { name: 'Nova pergunta' })).getByRole('button', {
        name: 'Cancelar',
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Adicionar pergunta' })).toHaveFocus(),
    );
  });

  it('valida texto repetido e o numero de opcoes', () => {
    const base = {
      id: null,
      tipo: 'ESCOLHA_UNICA' as const,
      texto: 'você já tocou algum instrumento?',
      finalidade: 'Para a turma',
      obrigatoria: false,
      opcoes: ['A'],
    };
    expect(validateDraft(base, [question()])).toEqual({
      texto: 'Já existe uma pergunta com este texto.',
      opcoes: 'Use de 2 a 8 opções.',
    });
    expect(validateDraft({ ...base, tipo: 'DATA', texto: 'Data da prova' }, [question()])).toEqual(
      {},
    );
  });
});
