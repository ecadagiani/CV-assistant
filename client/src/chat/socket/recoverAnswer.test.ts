/** An answer that the visitor waits for while their connection is cut, then replaced by another one. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import {
  answerIds,
  ask,
  beReady,
  cutConnection,
  historyQuestion,
  llmMessage,
  serveConversation,
  textMessage,
  textPayload,
} from '../../../test/helpers/openedConversation.ts';
import { getStore, getStoreValue, setStoreValue } from '../../../test/helpers/store.tsx';
import { leaveWatchedConversation, openWatchedConversation, wait } from '../../../test/helpers/watchedConversation.tsx';
import { DISABLED_INPUT_TIMEOUT, INPUT_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { postStart } from '../../services/api.ts';
import { buttonsState } from '../../store/buttons.ts';
import { answerState, isChatLoaderVisibleState, streamingMessageIdState } from '../../store/chat.ts';
import { isAnswerMissingState } from '../../store/delivery.ts';
import { inputTypeState, showInputState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import { sendMessage } from './sendMessage.ts';

vi.mock('../../services/api.ts');

const QUESTION = 'What did Alex do?';
const ANSWER = textMessage('q1_response0', 'Alex built robots.');

/** What the server knows of the conversation from now on. */
const serveHistory = (...history: object[]) => {
  serveConversation('conversation-1', history);
};

const comeBack = async () => {
  await beReady();
  await wait(0);
};

/** The stream of an answer starts, without a text yet. */
async function startStream(): Promise<void> {
  ask(QUESTION);
  await act(() => fakeSocket.receive('send_responses', { keepWaiting: true, responses: [llmMessage(ANSWER.id, '')] }));
}

/** The visitor reads the start of an answer when the connection is cut. */
async function cutText(): Promise<void> {
  await startStream();
  await act(() => fakeSocket.receive('send_stream', { content: 'Alex', isDone: false, messageId: ANSWER.id }));
  expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
  cutConnection();
}

beforeEach(openWatchedConversation);

afterEach(leaveWatchedConversation);

describe('an answer whose connection is lost', () => {
  it('shows once the connection is back, as if it had just come, with its replies', async () => {
    ask(QUESTION);
    cutConnection();
    expect(getStoreValue(isAnswerMissingState)).toBe(false);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(true);
    vi.mocked(postStart).mockResolvedValue({
      buttons: [{ text: { en: 'And before?', fr: 'And before?' } }],
      conversationId: 'conversation-1',
      responses: [historyQuestion(QUESTION), ANSWER],
      userId: 'user-1',
    });

    await comeBack();

    expect(vi.mocked(postStart).mock.lastCall?.[0]).toMatchObject({
      allConversations: false,
      conversationId: 'conversation-1',
      userId: 'user-1',
    });
    expect(getStore().get(messagesState).slice(1)).toMatchObject([{ isOwn: true }, { content: ANSWER.content }]);
    expect(getStore().get(messagesState).at(-1)?.isPast).toBeUndefined();
    expect(getStoreValue(buttonsState)).toHaveLength(1);
    expect(getStoreValue(answerState)).toBe('none');
    // the visitor is not greeted again
    expect(fakeSocket.emittedPayloads('send_init')).toHaveLength(1);
  });

  it('is looked for again when the silence ends, as the server was still preparing it', async () => {
    // the server trims the text
    ask(`${QUESTION} `);
    cutConnection();
    serveHistory(historyQuestion(QUESTION));
    await comeBack();
    expect(getStoreValue(answerState)).toBe('pending');

    serveHistory(historyQuestion(QUESTION), ANSWER);
    await wait(DISABLED_INPUT_TIMEOUT);

    // the opening, the connection that comes back, the end of the silence
    expect(postStart).toHaveBeenCalledTimes(3);
    expect(answerIds()).toStrictEqual(['greeting', ANSWER.id]);
    expect(getStoreValue(answerState)).toBe('none');
  });

  it('is missing after the silence, then still comes back with the next connection', async () => {
    ask(QUESTION);
    cutConnection();
    serveHistory(historyQuestion(QUESTION));
    await comeBack();
    await wait(DISABLED_INPUT_TIMEOUT - 1);
    expect(getStoreValue(isAnswerMissingState)).toBe(false);
    await wait(1);
    expect(getStoreValue(isAnswerMissingState)).toBe(true);

    cutConnection();
    serveHistory(historyQuestion(QUESTION), ANSWER);
    await comeBack();

    expect(getStoreValue(isAnswerMissingState)).toBe(false);
    expect(answerIds()).toStrictEqual(['greeting', ANSWER.id]);
  });

  it('completes in place the text that the visitor was reading, then adds the rest', async () => {
    await cutText();
    // nothing writes the end of it any more
    expect(getStoreValue(streamingMessageIdState)).toBeNull();
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(true);
    serveHistory(
      historyQuestion(QUESTION),
      llmMessage(ANSWER.id, 'Alex built robots.'),
      textMessage('q1_response1', 'Ask me more.'),
    );

    await comeBack();

    expect(getStore().get(messagesState).slice(2)).toMatchObject([
      { content: { text: 'Alex built robots.' }, id: 'q1_response0' },
      { id: 'q1_response1' },
    ]);
  });

  it('keeps the text that the visitor was reading above the error that ended it', async () => {
    await cutText();
    serveHistory(historyQuestion(QUESTION), textMessage(ANSWER.id, 'Something went wrong.'));

    await comeBack();

    expect(getStore().get(messagesState).slice(2)).toMatchObject([
      { content: { text: 'Alex' } },
      { content: 'Something went wrong.' },
    ]);
  });

  it('is the error alone when the visitor had read nothing of the text that it ended', async () => {
    await startStream();
    cutConnection();
    serveHistory(historyQuestion(QUESTION), textMessage(ANSWER.id, 'Something went wrong.'));

    await comeBack();

    expect(getStore().get(messagesState).slice(2)).toMatchObject([{ content: 'Something went wrong.' }]);
  });

  it('closes the contact form when it confirms the message, not when it answers an earlier cancellation', async () => {
    const toHistory = (type: string) => ({ ...historyQuestion(''), content: { content: {}, language: 'en', type } });
    const serveAnswer = (type: string) => {
      vi.mocked(postStart).mockResolvedValue({
        conversationId: 'conversation-1',
        input: { data: {}, type: INPUT_TYPE.DEFAULT },
        responses: [toHistory(type), ANSWER],
        userId: 'user-1',
      });
    };
    setStoreValue(showInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    act(() => {
      sendMessage(getStore(), {
        content: { body: 'Hello', email: 'visitor@example.test', name: 'Visitor' },
        language: 'en',
        type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
      });
    });
    cutConnection();

    serveAnswer(USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL);
    await comeBack();
    expect(getStoreValue(inputTypeState)).toMatchObject({ type: INPUT_TYPE.CONTACT_SIMPLE });

    serveAnswer(USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND);
    await wait(DISABLED_INPUT_TIMEOUT);
    expect(getStoreValue(inputTypeState)).toMatchObject({ type: INPUT_TYPE.DEFAULT });
    expect(answerIds()).toStrictEqual(['greeting', ANSWER.id]);
  });

  it('shows nothing in its place when the history ends with another question', async () => {
    ask(QUESTION);
    cutConnection();
    serveHistory(historyQuestion('And before?', 'q0'), textMessage('q0_response0', 'Alex studied.'));

    await comeBack();
    await wait(DISABLED_INPUT_TIMEOUT);

    expect(answerIds()).toStrictEqual(['greeting']);
    expect(getStoreValue(isAnswerMissingState)).toBe(true);
  });

  it('is missing when the server only knows the first time that the visitor asked the same question', async () => {
    ask(QUESTION);
    await act(() => fakeSocket.receive('send_responses', textPayload(ANSWER.id, ANSWER.content)));
    ask(` ${QUESTION}`);
    cutConnection();
    serveHistory(historyQuestion(QUESTION), ANSWER);

    await comeBack();
    await wait(DISABLED_INPUT_TIMEOUT);

    expect(answerIds()).toStrictEqual(['greeting', ANSWER.id]);
    expect(getStoreValue(isAnswerMissingState)).toBe(true);
  });
});
