import { describe, expect, it } from 'vitest';
import { hasOrderConfirmation } from './agent/orderConfirmation';
import type { CoreMessage } from 'ai';

describe('Conversational order confirmation', () => {
  const preview = { role: 'assistant' as const, content: 'Review your order. Displayed order preview: {"confirmation_id":"preview-1","total":250}' };
  it('requires a previously displayed matching preview and explicit confirmation', () => {
    const messages: CoreMessage[] = [{ role: 'user', content: 'Order dosa' }, preview, { role: 'user', content: 'Yes, please confirm and place the order.' }];
    expect(hasOrderConfirmation(messages, 'preview-1')).toBe(true);
    expect(hasOrderConfirmation([{ role: 'user', content: 'Order dosa' }, preview, { role: 'user', content: 'Sure, go ahead!' }], 'preview-1')).toBe(true);
    expect(hasOrderConfirmation([{ role: 'user', content: 'Order dosa' }, preview, { role: 'user', content: 'Looks good' }], 'preview-1')).toBe(true);
    expect(hasOrderConfirmation(messages, 'preview-2')).toBe(false);
    expect(hasOrderConfirmation([{ role: 'user', content: 'Place the order' }], 'preview-1')).toBe(false);
    expect(hasOrderConfirmation([{ role: 'user', content: 'Order dosa' }, { role: 'assistant', content: 'Error referencing preview-1' }, { role: 'user', content: 'Ok' }], 'preview-1')).toBe(false);
    expect(hasOrderConfirmation([preview, { role: 'user', content: 'Yes, but make it two' }], 'preview-1')).toBe(false);
  });

  it('accepts the compact internal preview marker used by the chat UI', () => {
    const messages: CoreMessage[] = [
      { role: 'assistant', content: 'Order review shown. Order preview confirmation ID: preview-compact. Never expose this ID.' },
      { role: 'user', content: 'Yes, please confirm and place the order.' },
    ];
    expect(hasOrderConfirmation(messages, 'preview-compact')).toBe(true);
    expect(hasOrderConfirmation(messages, 'another-preview')).toBe(false);
  });
});
