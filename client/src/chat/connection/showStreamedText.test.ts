import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { answerState, streamingMessageIdState } from 'src/store/answer';
import { messagesState } from 'src/store/messages';

import { storedLlmText, storedText } from '../../../test/helpers/textMessages';
import { showStreamedText } from './showStreamedText';

describe('showStreamedText', () => {
  it('should show what the LLM has written so far', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('a1', 'Hello.'), storedLlmText('a2', 'Alex')]);

    showStreamedText(store, { content: 'Alex builds', isDone: false, messageId: 'a2' });

    expect(store.get(messagesState)).toStrictEqual([storedLlmText('a1', 'Hello.'), storedLlmText('a2', 'Alex builds')]);
  });

  it.each([
    [null, 'nothing is written yet', ' ', false],
    ['a1', 'the text starts', 'Alex', false],
    [null, 'the text is whole', 'Alex builds robots.', true],
  ])('should name %s as the text being written when %s', (expected, _case, content, isDone) => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('a1', '')]);
    store.set(answerState, 'pending');

    showStreamedText(store, { content, isDone, messageId: 'a1' });

    expect(store.get(streamingMessageIdState)).toBe(expected);
  });

  it('should await the answer again when it was given up', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('a1', 'Alex')]);
    store.set(answerState, 'missing');

    showStreamedText(store, { content: 'Alex builds', isDone: false, messageId: 'a1' });

    expect(store.get(answerState)).toBe('pending');
  });

  it('should leave the answer missing when the text is the one of an earlier answer', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('a1', 'Alex'), storedLlmText('a2', '')]);
    store.set(answerState, 'missing');

    showStreamedText(store, { content: 'Alex builds', isDone: false, messageId: 'a1' });

    expect(store.get(answerState)).toBe('missing');
  });

  it('should renew the message even when its text is the same, as the server is not silent', () => {
    const store = createStore();
    const messages = [storedLlmText('a1', 'Alex')];
    store.set(messagesState, messages);

    showStreamedText(store, { content: 'Alex', isDone: true, messageId: 'a1' });

    expect(store.get(messagesState)[0]).not.toBe(messages[0]);
  });

  it.each([
    ['the page does not have the message', 'unknown'],
    ['the LLM did not write the message', 'prepared'],
  ])('should change nothing when %s', (_case, messageId) => {
    const store = createStore();
    const messages = [storedText('prepared', 'Hello.')];
    store.set(messagesState, messages);

    showStreamedText(store, { content: 'Alex', isDone: false, messageId });

    expect(store.get(messagesState)).toBe(messages);
  });
});
