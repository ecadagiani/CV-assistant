import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SERVER_SILENCE_DELAY } from 'src/constants';
import { postStart } from 'src/services/api';
import { answerState, isSendingBlockedState, isWaitingVisibleState } from 'src/store/answer';
import { isAnswerMissingState } from 'src/store/delivery';

import { fakeSocket } from '../../../test/helpers/fakeSocket';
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
} from '../../../test/helpers/openedConversation';
import { getStoreValue } from '../../../test/helpers/store';
import { leaveWatchedConversation, openWatchedConversation, wait } from '../../../test/helpers/watchedConversation';
import { leaveConversation } from './conversation';

vi.mock('src/services/api');

/** How long the last look for an answer can take, in ms. */
const LAST_LOOK_TIMEOUT = 2000;

const receive = (event: string, payload?: unknown) => act(() => fakeSocket.receive(event, payload));
const isWaiting = () => getStoreValue(isSendingBlockedState);

/** Checks that the chat still waits 1 ms before the timeout, and stops waiting at the timeout. */
async function expectTimeout() {
  await wait(SERVER_SILENCE_DELAY - 1);
  expect(isWaiting()).toBe(true);
  await wait(1);
  expect(isWaiting()).toBe(false);
}

beforeEach(openWatchedConversation);

afterEach(leaveWatchedConversation);

describe('useWatchServerSilence', () => {
  it('waits until the answer comes', async () => {
    expect(isWaiting()).toBe(false);
    ask('What does Alex do?');
    expect(isWaiting()).toBe(true);

    await receive('send_responses', textPayload('answer', 'Alex builds robots.'));
    expect(isWaiting()).toBe(false);
    await wait(SERVER_SILENCE_DELAY);
    expect(getStoreValue(isAnswerMissingState)).toBe(false);
  });

  it(`gives the answer up after ${String(SERVER_SILENCE_DELAY)} ms of silence, for each question`, async () => {
    ask('What does Alex do?');
    expect(getStoreValue(isWaitingVisibleState)).toBe(true);
    await expectTimeout();
    expect(getStoreValue(isAnswerMissingState)).toBe(true);
    expect(getStoreValue(isWaitingVisibleState)).toBe(false);

    ask('And before?');
    expect(getStoreValue(isAnswerMissingState)).toBe(false);
    await expectTimeout();
    expect(getStoreValue(isAnswerMissingState)).toBe(true);
  });

  it('waits again, with a new timeout, at each new text of a streamed answer', async () => {
    const text = (content: string) => receive('send_stream', { content, isDone: false, messageId: 'streamed' });
    ask('What does Alex do?');
    await receive('send_responses', {
      keepWaiting: true,
      responses: [llmMessage('streamed', '')],
    });
    await wait(SERVER_SILENCE_DELAY - 1);

    await text('Alex');
    await expectTimeout();
    // the visitor reads the start of the answer: it is not missing
    expect(getStoreValue(isAnswerMissingState)).toBe(false);

    await text('Alex goes hiking'); // the server was only slow
    expect(isWaiting()).toBe(true);
    await expectTimeout();
  });

  it('counts only while the connection is open, from its start when it comes back', async () => {
    ask('What does Alex do?');
    await wait(SERVER_SILENCE_DELAY - 1);
    cutConnection();
    // they can ask something else meanwhile
    expect(isWaiting()).toBe(false);
    await wait(SERVER_SILENCE_DELAY * 2);
    expect(getStoreValue(isAnswerMissingState)).toBe(false);

    serveConversation('conversation-1');
    await beReady();
    await expectTimeout();
    expect(getStoreValue(isAnswerMissingState)).toBe(true);
  });
});

describe('an answer that does not come', () => {
  it('is missing when the last look for it lasts too long', async () => {
    ask('What does Alex do?');
    vi.mocked(postStart).mockReturnValue(new Promise(() => undefined));
    await wait(SERVER_SILENCE_DELAY);
    expect(getStoreValue(answerState)).toBe('pending');

    await wait(LAST_LOOK_TIMEOUT);
    expect(getStoreValue(answerState)).toBe('missing');
  });

  it('is missing when the last look for it fails, which is reported', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = new Error('/api/start answered 500');
    ask('What does Alex do?');
    vi.mocked(postStart).mockRejectedValue(error);

    await wait(SERVER_SILENCE_DELAY);

    expect(getStoreValue(answerState)).toBe('missing');
    expect(consoleError).toHaveBeenCalledExactlyOnceWith('recover the answer', error);
  });

  it('shows once when it comes by itself during the last look for it', async () => {
    ask('What does Alex do?');
    const start = Promise.withResolvers<unknown>();
    vi.mocked(postStart).mockReturnValue(start.promise);
    await wait(SERVER_SILENCE_DELAY);

    // an error has another id in the history
    await act(() => fakeSocket.receive('send_responses', { ...textPayload('error_1', 'Sorry.'), keepWaiting: true }));
    start.resolve({
      conversationId: 'conversation-1',
      responses: [historyQuestion('What does Alex do?'), textMessage('q1_response0', 'Sorry.')],
      userId: 'user-1',
    });
    await wait(0);

    expect(answerIds()).toStrictEqual(['greeting', 'error_1']);
    expect(getStoreValue(answerState)).toBe('pending');
  });

  it('is not missing when the server ends the wait without a message during the last look for it', async () => {
    ask('What does Alex do?');
    const start = Promise.withResolvers<unknown>();
    vi.mocked(postStart).mockReturnValue(start.promise);
    await wait(SERVER_SILENCE_DELAY);

    await receive('send_responses', { responses: [] });
    start.resolve({ conversationId: 'conversation-1', responses: [], userId: 'user-1' });
    await wait(0);

    expect(getStoreValue(answerState)).toBe('none');
  });

  it('is still awaited when the connection comes back during the last look for it', async () => {
    const question = 'What does Alex do?';
    ask(question);
    vi.mocked(postStart).mockReturnValue(new Promise(() => undefined));
    await wait(SERVER_SILENCE_DELAY);
    cutConnection();
    serveConversation('conversation-1', [historyQuestion(question)]);
    await beReady();

    await wait(LAST_LOOK_TIMEOUT);
    expect(getStoreValue(answerState)).toBe('pending');

    serveConversation('conversation-1', [
      historyQuestion(question),
      textMessage('q1_response0', 'Alex builds robots.'),
    ]);
    await wait(SERVER_SILENCE_DELAY - LAST_LOOK_TIMEOUT);
    expect(answerIds()).toStrictEqual(['greeting', 'q1_response0']);
  });

  it('is not looked for once the visitor has left the conversation', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    ask('What does Alex do?');
    const start = Promise.withResolvers<unknown>();
    vi.mocked(postStart).mockReturnValue(start.promise);
    await wait(SERVER_SILENCE_DELAY);

    leaveConversation();
    start.resolve({
      conversationId: 'conversation-1',
      responses: [historyQuestion('What does Alex do?'), textMessage('q1_response0', 'Alex builds robots.')],
      userId: 'user-1',
    });
    await wait(0);

    expect(answerIds()).toStrictEqual(['greeting']);
    expect(consoleError).not.toHaveBeenCalled();
  });
});
