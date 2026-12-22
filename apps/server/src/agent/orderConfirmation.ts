import type { CoreMessage } from 'ai';

function textOf(message: CoreMessage | undefined): string {
  return typeof message?.content === 'string' ? message.content : '';
}

// A preview must have been shown in a previous assistant turn before a new
// user turn can confirm it. A preview created during this turn does not count.
export function hasOrderConfirmation(messages: CoreMessage[], confirmationId: string): boolean {
  if (!confirmationId) return false;
  const lastUser = messages.map((message) => message.role).lastIndexOf('user');
  if (lastUser < 1) return false;
  const answer = textOf(messages[lastUser]).toLowerCase().replace(/[,.!]+/g, ' ').replace(/\s+/g, ' ').trim();
  const confirmed = /^(yes|yes please|yes confirm|yes please confirm and place the order|confirm|confirm order|confirm the order|place it|place order|place the order|haan|haan confirm|haan kar do)$/.test(answer);
  const priorAssistant = messages.slice(0, lastUser).reverse().find((message) => message.role === 'assistant');
  return confirmed && textOf(priorAssistant).includes('Displayed order preview:') &&
    textOf(priorAssistant).includes(`"confirmation_id":"${confirmationId}"`);
}
