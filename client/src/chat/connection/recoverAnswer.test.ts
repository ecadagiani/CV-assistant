import { createStore } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import type { ReceivedMessage } from 'src/services/serverSchemas';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';
import { postStart } from 'src/services/api';
import { answerState } from 'src/store/answer';
import { messagesState } from 'src/store/messages';
import { suggestedRepliesState } from 'src/store/suggestedReplies';

import {
  serverLlmText,
  serverText,
  storedLlmText,
  storedQuestion,
  storedText,
} from '../../../test/helpers/textMessages';
import { findAnswers, recoverAnswer } from './recoverAnswer';

vi.mock('src/services/api');

/** A question as the server keeps it: with an id of its own. */
const serverQuestion = (text: string) =>
  ({
    content: { content: { text }, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT },
    date: '2026-12-07T10:00:00.000Z',
    id: 'server-question',
    isUser: true,
    type: RESPONSE_TYPE.USER_MESSAGE,
  }) satisfies ReceivedMessage;

describe('findAnswers', () => {
  it('should give what follows the last question of the page in the history', () => {
    const history = [serverText('greeting', 'Hello'), serverQuestion('Who is Alex?'), serverText('a1', 'A developer.')];
    const messages = [storedText('greeting', 'Hello'), storedQuestion('q1', 'Who is Alex?')];

    expect(findAnswers(history, messages)).toStrictEqual([serverText('a1', 'A developer.')]);
  });

  it('should find the question when the server trimmed its text', () => {
    const history = [serverQuestion('Who is Alex?'), serverText('a1', 'A developer.')];

    expect(findAnswers(history, [storedQuestion('q1', ' Who is Alex? ')])).toStrictEqual([
      serverText('a1', 'A developer.'),
    ]);
  });

  it.each([
    ['the answer is not ready', [serverQuestion('Who is Alex?')], [storedQuestion('q1', 'Who is Alex?')]],
    [
      'the last question of the server is another one',
      [serverQuestion('Hi'), serverText('a1', 'Hello')],
      [storedQuestion('q1', 'Who is Alex?')],
    ],
    [
      'the server only knows the first of two equal questions',
      [serverQuestion('Who is Alex?'), serverText('a1', 'A developer.')],
      [storedQuestion('q1', 'Who is Alex?'), storedText('a1', 'A developer.'), storedQuestion('q2', 'Who is Alex?')],
    ],
    [
      'the visitor has asked nothing',
      [serverQuestion('Hi'), serverText('a1', 'Hello')],
      [storedText('greeting', 'Hello')],
    ],
  ])('should give nothing when %s', (_case, history, messages) => {
    expect(findAnswers(history, messages)).toStrictEqual([]);
  });

  it('should not take the answer to a canceled contact form for the one to a sent form', () => {
    const canceled = {
      ...serverQuestion(''),
      content: { content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL },
    };
    const sent = {
      ...storedQuestion('q1', ''),
      content: {
        content: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
        language: 'en',
        type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
      },
    };

    expect(findAnswers([canceled, serverText('a1', 'Canceled.')], [sent])).toStrictEqual([]);
  });

  it('should complete the text that the visitor was reading in its place', () => {
    const history = [serverQuestion('Who is Alex?'), serverLlmText('a1', 'A developer.')];
    const messages = [storedQuestion('q1', 'Who is Alex?'), storedLlmText('a1', 'A dev')];

    expect(findAnswers(history, messages)).toStrictEqual([serverLlmText('a1', 'A developer.')]);
  });
});

describe('recoverAnswer', () => {
  const HANDLERS = { onRestart: () => undefined, signal: new AbortController().signal };

  const START = {
    buttons: [{ payload: 'skills', text: 'Skills' }],
    conversationId: 'conversation-1',
    responses: [serverQuestion('Who is Alex?'), serverText('a1', 'A developer.')],
    userSecret: 'secret-1',
  };

  it('should show the answer of the history as if it had just come', async () => {
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'Who is Alex?')]);
    store.set(answerState, 'pending');

    await recoverAnswer(store, HANDLERS);

    expect(store.get(messagesState)).toStrictEqual([
      storedQuestion('q1', 'Who is Alex?'),
      storedText('a1', 'A developer.'),
    ]);
    expect(store.get(suggestedRepliesState)).toMatchObject([{ payload: 'skills' }]);
    expect(store.get(answerState)).toBe('none');
  });

  it('should show the error below the text that the visitor was reading when the LLM broke off', async () => {
    vi.mocked(postStart).mockResolvedValue({
      ...START,
      responses: [
        serverQuestion('Who is Alex?'),
        serverLlmText('a1', 'A developer and'),
        serverText('a2', 'An error occurred.'),
      ],
    });
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'Who is Alex?'), storedLlmText('a1', 'A dev')]);

    await recoverAnswer(store, HANDLERS);

    expect(store.get(messagesState)).toStrictEqual([
      storedQuestion('q1', 'Who is Alex?'),
      storedLlmText('a1', 'A developer and'),
      storedText('a2', 'An error occurred.'),
    ]);
  });

  it('should show the error in place of the text when the LLM failed before its first word', async () => {
    vi.mocked(postStart).mockResolvedValue({
      ...START,
      responses: [serverQuestion('Who is Alex?'), serverText('a1', 'An error occurred.')],
    });
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'Who is Alex?'), storedLlmText('a1', '')]);

    await recoverAnswer(store, HANDLERS);

    expect(store.get(messagesState)).toStrictEqual([
      storedQuestion('q1', 'Who is Alex?'),
      storedText('a1', 'An error occurred.'),
    ]);
  });

  it('should give the question the language of the answer that it finds', async () => {
    vi.mocked(postStart).mockResolvedValue({ ...START, language: 'fr' });
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'Who is Alex?')]);

    await recoverAnswer(store, HANDLERS);

    expect(store.get(messagesState)[0]).toHaveProperty('content.language', 'fr');
  });

  it('should go on waiting when the answer is not in the history', async () => {
    vi.mocked(postStart).mockResolvedValue({ ...START, responses: [serverQuestion('Who is Alex?')] });
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'Who is Alex?')]);
    store.set(answerState, 'pending');

    await recoverAnswer(store, HANDLERS);

    expect(store.get(answerState)).toBe('pending');
  });

  it('should leave the history aside when the answer comes by itself meanwhile', async () => {
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'Who is Alex?')]);

    const isRecovered = recoverAnswer(store, HANDLERS);
    store.set(messagesState, [storedQuestion('q1', 'Who is Alex?'), storedText('error', 'An error occurred.')]);
    await isRecovered;

    expect(store.get(messagesState)).toStrictEqual([
      storedQuestion('q1', 'Who is Alex?'),
      storedText('error', 'An error occurred.'),
    ]);
  });

  it('should report a failure of the API', async () => {
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();
    vi.mocked(postStart).mockRejectedValue(new Error('/api/start answered 500'));

    await recoverAnswer(createStore(), HANDLERS);

    expect(consoleError).toHaveBeenCalledExactlyOnceWith('recover the answer', new Error('/api/start answered 500'));
  });

  it('should show and report nothing when the visitor leaves the conversation meanwhile', async () => {
    const consoleError = vi.spyOn(console, 'error').mockReturnValue();
    vi.mocked(postStart).mockResolvedValue(START);
    const store = createStore();
    store.set(messagesState, [storedQuestion('q1', 'Who is Alex?')]);
    const visit = new AbortController();

    const isRecovered = recoverAnswer(store, { ...HANDLERS, signal: visit.signal });
    visit.abort();
    await isRecovered;

    expect(store.get(messagesState)).toStrictEqual([storedQuestion('q1', 'Who is Alex?')]);
    expect(consoleError).not.toHaveBeenCalled();
  });
});
