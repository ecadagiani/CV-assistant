import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { storedQuestion, storedText } from '../../test/helpers/textMessages';
import { conversationState } from './conversation';

describe('conversationState', () => {
  it('should put each part of a conversation on the page', () => {
    const store = createStore();
    const conversation = {
      answer: 'missing' as const,
      buttons: [{ id: 'button-1', payload: 'skills', text: 'Skills' }],
      contactFields: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
      draft: { value: 'What did' },
      id: 'conversation-1',
      input: { data: {}, type: 'CONTACT_SIMPLE' as const },
      messages: [storedText('greeting', 'Hello')],
      waitingMessage: storedQuestion('q1', 'What does Alex do?'),
    };

    store.set(conversationState, conversation);

    expect(store.get(conversationState)).toStrictEqual(conversation);
  });
});
