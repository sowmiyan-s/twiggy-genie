import type { CoreMessage } from 'ai';

function textOf(message: CoreMessage | undefined): string {
  return typeof message?.content === 'string' ? message.content : '';
}

const AFFIRMATIVE_CONFIRMATION_RE =
  /^(yes|yes please|yes confirm|yes please confirm|yes please confirm and place the order|yes order it|yes place it|yes go ahead|confirm|confirm order|confirm the order|confirm high value|place it|place order|place the order|order it|ok|okay|ok go ahead|okay go ahead|sure|sure go ahead|yep|yeah|looks good|sounds good|go ahead|haan|haan confirm|haan kar do|kar do|theek hai)$/;

// A preview must have been shown in a previous assistant turn before a new
// user turn can confirm it. A preview created during this turn does not count.
export function hasOrderConfirmation(messages: CoreMessage[], confirmationId: string): boolean {
  if (!confirmationId) return false;
  const lastUser = messages.map((message) => message.role).lastIndexOf('user');
  if (lastUser < 1) return false;
  const answer = textOf(messages[lastUser]).toLowerCase().replace(/[,.!]+/g, ' ').replace(/\s+/g, ' ').trim();
  const confirmed = AFFIRMATIVE_CONFIRMATION_RE.test(answer);
  const priorAssistant = messages.slice(0, lastUser).reverse().find((message) => message.role === 'assistant');
  const priorText = textOf(priorAssistant);
  return (
    confirmed &&
    (priorText.includes(`Order preview confirmation ID: ${confirmationId}.`) ||
      priorText.includes(`"confirmation_id":"${confirmationId}"`) ||
      priorText.includes(`"confirmation_id": "${confirmationId}"`))
  );
}
