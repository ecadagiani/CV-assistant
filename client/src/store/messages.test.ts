import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { RESPONSE_TYPE, UNREADABLE, USER_MESSAGE_TYPE } from 'src/constants';

import type { ChatMessage } from './messages';

import { storedLlmText, storedQuestion, storedText } from '../../test/helpers/textMessages';
import {
  addMessageAction,
  lastMessageState,
  messagesState,
  setQuestionLanguageAction,
  shownMessagesState,
  waitingMessageState,
} from './messages';

const DATE = new Date('2026-12-07T10:00:00.000Z');

const question = (id: string, language: string) => ({
  ...storedQuestion(id, 'Bonjour'),
  content: { content: { text: 'Bonjour' }, language, type: USER_MESSAGE_TYPE.DEFAULT },
});

describe('addMessageAction', () => {
  it('should add a message at the end', () => {
    const store = createStore();
    store.set(messagesState, [storedText('a1', 'One')]);

    store.set(addMessageAction, storedText('a2', 'Two'));

    expect(store.get(messagesState)).toStrictEqual([storedText('a1', 'One'), storedText('a2', 'Two')]);
  });

  it('should replace the message with the same id, at its place', () => {
    const store = createStore();
    store.set(messagesState, [storedText('a1', 'One'), storedText('a2', 'Two')]);

    store.set(addMessageAction, storedText('a1', 'Edited'));

    expect(store.get(messagesState)).toStrictEqual([storedText('a1', 'Edited'), storedText('a2', 'Two')]);
  });

  it('should keep the same list when the message is already shown, so that the chat does not scroll', () => {
    const store = createStore();
    const messages = [storedLlmText('a1', 'Hello')];
    store.set(messagesState, messages);

    store.set(addMessageAction, storedLlmText('a1', 'Hello'));

    expect(store.get(messagesState)).toBe(messages);
  });
});

describe('setQuestionLanguageAction', () => {
  it('should change the language of the last question only', () => {
    const store = createStore();
    store.set(messagesState, [question('q1', 'en'), question('q2', 'en'), storedText('a2', 'Two')]);

    store.set(setQuestionLanguageAction, 'fr');

    expect(store.get(messagesState)).toStrictEqual([
      question('q1', 'en'),
      question('q2', 'fr'),
      storedText('a2', 'Two'),
    ]);
  });

  it.each([
    ['the question already has it', question('q1', 'fr')],
    ['the question comes from the history', { ...question('q1', 'en'), isPast: true }],
    ['nothing was asked', storedText('greeting', 'Hello')],
  ])('should keep the same list when %s', (_case, message) => {
    const store = createStore();
    const messages: ChatMessage[] = [message];
    store.set(messagesState, messages);

    store.set(setQuestionLanguageAction, 'fr');

    expect(store.get(messagesState)).toBe(messages);
  });
});

describe('shownMessagesState', () => {
  it('should leave out a message without content', () => {
    const store = createStore();
    store.set(messagesState, [
      storedText('empty', ''),
      { date: DATE, id: 'restart', isOwn: false, type: RESPONSE_TYPE.RESTART },
    ]);

    expect(store.get(shownMessagesState)).toStrictEqual([]);
  });

  it('should keep a message that the client cannot read', () => {
    const store = createStore();
    store.set(messagesState, [{ date: DATE, id: 'unreadable', isOwn: false, type: UNREADABLE }]);

    expect(store.get(shownMessagesState)).toHaveLength(1);
  });

  it('should keep the answer of the LLM before its first word', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('answer', '')]);

    expect(store.get(shownMessagesState)).toStrictEqual([storedLlmText('answer', '')]);
  });

  it('should show the message that waits under the others', () => {
    const store = createStore();
    store.set(waitingMessageState, question('q1', 'en'));

    store.set(messagesState, [storedText('greeting', 'Hello')]);

    expect(store.get(shownMessagesState)).toStrictEqual([storedText('greeting', 'Hello'), question('q1', 'en')]);
  });
});

describe('lastMessageState', () => {
  it('should give the last message', () => {
    const store = createStore();
    store.set(messagesState, [storedText('a1', 'One'), storedText('a2', 'Two')]);

    expect(store.get(lastMessageState)).toStrictEqual(storedText('a2', 'Two'));
  });

  it('should give the message that waits when there is one', () => {
    const store = createStore();
    store.set(messagesState, [storedText('a1', 'One')]);
    store.set(waitingMessageState, question('q1', 'en'));

    expect(store.get(lastMessageState)).toStrictEqual(question('q1', 'en'));
  });
});
