/** The answer that the LLM writes for this visitor, event by event, as ServerResponses describes it. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SERVER_MESSAGES } from '../../../test/helpers/serverPayloads.ts';
import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { buttonsState } from '../../store/buttons.ts';
import { isAnswerPendingState, isChatLoaderVisibleState } from '../../store/chat.ts';
import { inputTypeState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import onSendResponseSocket from './onSendResponseSocket.ts';
import onSendStreamSocket from './onSendStreamSocket.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const WAITING = { content: 'Let me think...', date: DATE, id: 'waiting', type: RESPONSE_TYPE.TEXT_RESPONSE };
const REPLIES = [{ text: { en: 'And before?', fr: 'And before?' } }];
const DEFAULT_INPUT = { data: {}, type: INPUT_TYPE.DEFAULT };
const TIMELINE = { ...SERVER_MESSAGES.TIMELINE, id: 'q1_response1' };

const llmText = (text: string) => ({
  content: { isVerified: false, text },
  date: DATE,
  id: 'q1_response0',
  type: RESPONSE_TYPE.LLM_RESPONSE,
});

/** Plays an event of the server, and the pauses that the chat puts between its messages. */
async function receive(payload: unknown) {
  const done = onSendResponseSocket(getStore(), payload);
  await act(() => vi.runAllTimersAsync());
  await done;
}

function stream(content: string, isDone: boolean) {
  act(() => {
    onSendStreamSocket(getStore(), { content, isDone, messageId: 'q1_response0' });
  });
}

const startStream = () => receive({ buttons: [], keepWaiting: true, responses: [{ ...llmText(''), noDelay: true }] });

/** What the visitor sees of the progress of the answer. */
const progress = () => ({
  isLoaderVisible: getStoreValue(isChatLoaderVisibleState),
  isPending: getStoreValue(isAnswerPendingState),
});

const shownMessages = () => (getStoreValue(messagesState) as { content: unknown; id: string }[]).slice(1);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(DATE) });
  resetStore();
  setStoreValue(messagesState, [
    {
      content: { content: { text: 'What did Alex do?' }, type: USER_MESSAGE_TYPE.DEFAULT },
      date: new Date(DATE),
      id: 'question',
      isOwn: true,
      type: RESPONSE_TYPE.USER_MESSAGE,
    },
  ]);
  setStoreValue(buttonsState, [{ id: 'button-1', payload: 'skills', text: 'Skills' }]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('an answer of the LLM', () => {
  it('streams its text after the waiting message, then ends with its layouts and its replies', async () => {
    await receive({ keepWaiting: true, responses: [WAITING] });
    expect(progress()).toStrictEqual({ isLoaderVisible: true, isPending: true });

    await startStream();
    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: true });
    expect(getStoreValue(buttonsState)).toStrictEqual([]);

    stream('Alex', false);
    stream('Alex worked <b>here', true);
    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: true });
    expect(shownMessages()).toMatchObject([{ id: 'waiting' }, { content: { text: 'Alex worked <b>here' } }]);

    await receive({
      buttons: REPLIES,
      input: DEFAULT_INPUT,
      responses: [llmText('Alex worked <b>here</b>'), TIMELINE],
    });
    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: false });
    expect(shownMessages()).toMatchObject([
      { id: 'waiting' },
      { content: { text: 'Alex worked <b>here</b>' }, id: 'q1_response0' },
      { id: 'q1_response1', type: RESPONSE_TYPE.TIMELINE },
    ]);
    expect(getStoreValue(buttonsState)).toMatchObject(REPLIES);
  });

  it('opens the contact form with the complete message only', async () => {
    await startStream();
    stream('Write to Alex below.', true);
    expect(getStoreValue(inputTypeState)).toStrictEqual(DEFAULT_INPUT);

    const input = { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE };
    await receive({ buttons: [], input, responses: [llmText('Write to Alex below.')] });

    expect(getStoreValue(inputTypeState)).toStrictEqual(input);
    expect(getStoreValue(isAnswerPendingState)).toBe(false);
  });

  it('keeps the text already shown when the stream fails, with the error below', async () => {
    await startStream();
    stream('Alex wor', false);

    await receive({ responses: [{ ...WAITING, content: 'Something went wrong.', id: 'error_1' }] });

    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: false });
    expect(shownMessages()).toMatchObject([{ content: { text: 'Alex wor' } }, { content: 'Something went wrong.' }]);
  });

  it('comes in one event from the cache', async () => {
    await receive({ buttons: REPLIES, input: DEFAULT_INPUT, responses: [llmText('Alex worked here.'), TIMELINE] });

    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: false });
    expect(shownMessages()).toMatchObject([{ id: 'q1_response0' }, { id: 'q1_response1' }]);
    expect(getStoreValue(buttonsState)).toMatchObject(REPLIES);
  });

  it('shows the loader again for the next question', async () => {
    const question = getStoreValue(messagesState) as object[];
    await receive({ responses: [llmText('Alex worked here.')] });

    setStoreValue(isAnswerPendingState, true);
    setStoreValue(messagesState, [...(getStoreValue(messagesState) as object[]), ...question]);

    expect(progress()).toStrictEqual({ isLoaderVisible: true, isPending: true });
  });
});
