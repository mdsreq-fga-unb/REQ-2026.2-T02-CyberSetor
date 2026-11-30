import { describe, expect, it } from 'vitest';
import {
  confirmationMessage,
  shareMessage,
  whatsappChatUrl,
  whatsappShareUrl,
} from './share-message';

describe('mensagem de divulgacao', () => {
  it('monta a mensagem com titulo, data, local e link', () => {
    expect(
      shareMessage(
        { titulo: 'Oficina de serigrafia', data: '2026-11-10', local: 'Setor Comercial Sul' },
        'https://exemplo.org/inscrever/abc',
      ),
    ).toBe(
      'Inscrições abertas: Oficina de serigrafia\n10/11/2026 · Setor Comercial Sul\n\nInscreva-se pelo link: https://exemplo.org/inscrever/abc',
    );
  });

  it('codifica a mensagem no link do WhatsApp', () => {
    expect(whatsappShareUrl('Oficina & mostra\nlink')).toBe(
      'https://wa.me/?text=Oficina%20%26%20mostra%0Alink',
    );
  });

  it('monta a mensagem de confirmacao com nome, atividade e data', () => {
    expect(
      confirmationMessage('Ana', { titulo: 'Oficina de serigrafia', data: '2026-11-10' }),
    ).toBe(
      'Olá, Ana! Aqui é do Instituto No Setor. Você se inscreveu em Oficina de serigrafia, dia 10/11/2026. Você confirma a participação?',
    );
  });

  it('abre a conversa com o numero da pessoa, com o 55 uma vez so', () => {
    expect(whatsappChatUrl('61999998888', 'Oi & tchau')).toBe(
      'https://wa.me/5561999998888?text=Oi%20%26%20tchau',
    );
    expect(whatsappChatUrl('6133334444', 'Oi')).toBe('https://wa.me/556133334444?text=Oi');
    expect(whatsappChatUrl('5561999998888', 'Oi')).toBe('https://wa.me/5561999998888?text=Oi');
    expect(whatsappChatUrl('55999998888', 'Oi')).toBe('https://wa.me/5555999998888?text=Oi');
  });
});
