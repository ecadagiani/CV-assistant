import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { USER_MESSAGE_TYPE } from 'src/constants';

import { storedQuestion, storedText } from '../../test/helpers/textMessages';
import { isArrivalState } from './arrival';
import { connectionPhaseState } from './connection';
import { conversationIdState } from './identity';
import { messagesState } from './messages';

const GREETING = storedText('greeting', 'Hello');
const QUESTION = storedQuestion('question', 'What does Alex do?');
/** Stored by the server at each visit. */
const OPENING = { ...QUESTION, content: { type: USER_MESSAGE_TYPE.INITIATE }, id: 'opening' };

describe('isArrivalState', () => {
  it('should be true when a new visitor opens the page', () => {
    expect(createStore().get(isArrivalState)).toBe(true);
  });

  it('should be true when the visitor has only been greeted', () => {
    const store = createStore();
    store.set(messagesState, [OPENING, GREETING]);

    expect(store.get(isArrivalState)).toBe(true);
  });

  it('should be false when the visitor has asked a question', () => {
    const store = createStore();
    store.set(messagesState, [OPENING, GREETING, QUESTION]);

    expect(store.get(isArrivalState)).toBe(false);
  });

  it.each([
    [false, 'starting'],
    [false, 'failed'],
    [true, 'joining'],
  ] as const)(
    'should be %s when a visitor who comes back sees an empty page and the phase is %s',
    (expected, phase) => {
      const store = createStore();
      store.set(conversationIdState, 'conversation-1');
      store.set(connectionPhaseState, phase);

      expect(store.get(isArrivalState)).toBe(expected);
    },
  );

  it('should stay true when the connection fails after the greeting of a visitor who comes back', () => {
    const store = createStore();
    store.set(conversationIdState, 'conversation-1');
    store.set(messagesState, [OPENING, GREETING]);
    store.set(connectionPhaseState, 'failed');

    expect(store.get(isArrivalState)).toBe(true);
  });
});
