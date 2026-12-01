import { formatDate } from '@/lib/br';

/** Texto inicial da mensagem de divulgação, no formato que o Instituto já dispara: editável antes de enviar. */
export function shareMessage(
  activity: { titulo: string; data: string; local: string },
  url: string,
): string {
  return [
    `Inscrições abertas: ${activity.titulo}`,
    `${formatDate(activity.data)} · ${activity.local}`,
    '',
    `Inscreva-se pelo link: ${url}`,
  ].join('\n');
}

/** Abre o WhatsApp de quem divulga com a mensagem pronta; a pessoa escolhe para quem enviar. */
export function whatsappShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function confirmationMessage(nome: string, activity: { titulo: string; data: string }) {
  return `Olá, ${nome}! Aqui é do Instituto No Setor. Você se inscreveu em ${activity.titulo}${activity.data ? `, dia ${formatDate(activity.data)}` : ''}. Você confirma a participação?`;
}

/** Conversa no WhatsApp com o número da pessoa; o telefone guardado vem só com DDD. */
export function whatsappChatUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const withCountry = /^55\d{10,11}$/.test(digits) ? digits : `55${digits}`;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(message)}`;
}
