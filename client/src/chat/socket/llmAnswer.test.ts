/** The answer that the LLM writes for this visitor, event by event, as ServerResponses describes it. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ERROR_PAYLOAD, SERVER_MESSAGES, WAITING_PAYLOAD } from '../../../test/helpers/serverPayloads.ts';
import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import i18n from '../../i18n/index.ts';
import { buttonsState } from '../../store/buttons.ts';
import { isAnswerPendingState, isChatLoaderVisibleState } from '../../store/chat.ts';
import { contactInputValueState, inputTypeState, showInputState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import onSendResponseSocket from './onSendResponseSocket.ts';
import onSendStreamSocket from './onSendStreamSocket.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const TEXT_ID = 'q1_response0';
const REPLIES = [{ text: { en: 'And before?', fr: 'And before?' } }];
const DEFAULT_INPUT = { data: {}, type: INPUT_TYPE.DEFAULT };
const TIMELINE = { ...SERVER_MESSAGES.TIMELINE, id: 'q1_response1' };

const llmText = (text: string) => ({
  content: { isVerified: false, text },
  date: DATE,
  id: TEXT_ID,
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
    onSendStreamSocket(getStore(), { content, isDone, messageId: TEXT_ID });
  });
}

const startStream = () => receive({ buttons: [], keepWaiting: true, responses: [{ ...llmText(''), noDelay: true }] });

/** The complete message that ends the stream, with these parts in place of the usual ones. */
const complete = (parts: object) => ({
  buttons: REPLIES,
  completesResponseId: TEXT_ID,
  input: DEFAULT_INPUT,
  language: 'en',
  responses: [llmText('Alex worked here.'), TIMELINE],
  ...parts,
});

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
    await receive(WAITING_PAYLOAD);
    expect(progress()).toStrictEqual({ isLoaderVisible: true, isPending: true });

    await startStream();
    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: true });
    expect(getStoreValue(buttonsState)).toStrictEqual([]);

    stream('Alex', false);
    stream('Alex worked <b>here', true);
    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: true });
    expect(shownMessages()).toMatchObject([
      { id: WAITING_PAYLOAD.responses[0]?.id },
      { content: { text: 'Alex worked <b>here' } },
    ]);

    await receive(complete({ responses: [llmText('Alex worked <b>here</b>'), TIMELINE] }));
    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: false });
    expect(shownMessages()).toMatchObject([
      { id: WAITING_PAYLOAD.responses[0]?.id },
      { content: { text: 'Alex worked <b>here</b>' }, id: 'q1_response0' },
      { id: 'q1_response1', type: RESPONSE_TYPE.TIMELINE },
    ]);
    expect(getStoreValue(buttonsState)).toMatchObject(REPLIES);
  });

  it('ends as usual when the waiting message lands below its text', async () => {
    // held for the pause between two messages: its timer does not run before the text starts
    const [waiting] = WAITING_PAYLOAD.responses;
    const done = onSendResponseSocket(getStore(), {
      ...WAITING_PAYLOAD,
      responses: [{ ...waiting, noDelay: false }],
    });
    await startStream();
    await done;
    expect(shownMessages()).toMatchObject([{ id: TEXT_ID }, { id: waiting?.id }]);

    await receive(complete({}));

    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: false });
    expect(shownMessages()).toMatchObject([
      { content: { text: 'Alex worked here.' } },
      { id: waiting?.id },
      { type: RESPONSE_TYPE.TIMELINE },
    ]);
    expect(getStoreValue(buttonsState)).toMatchObject(REPLIES);
  });

  it('opens the contact form with the complete message only', async () => {
    await startStream();
    stream('Write to Alex below.', true);
    expect(getStoreValue(inputTypeState)).toStrictEqual(DEFAULT_INPUT);

    const input = { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE };
    await receive(complete({ buttons: [], input, responses: [llmText('Write to Alex below.')] }));

    expect(getStoreValue(inputTypeState)).toStrictEqual(input);
    expect(getStoreValue(isAnswerPendingState)).toBe(false);
  });

  it('keeps the text already shown when the stream fails, with the error below', async () => {
    await startStream();
    stream('Alex wor', false);

    await receive(ERROR_PAYLOAD);

    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: false });
    expect(shownMessages()).toMatchObject(
      [{ content: { text: 'Alex wor' } }, ERROR_PAYLOAD.responses[0]].map((message) => ({ content: message?.content })),
    );
  });

  it('is replaced by the error when it ends without text', async () => {
    await startStream();
    stream('', true);

    const error = { ...ERROR_PAYLOAD.responses[0], id: TEXT_ID };
    await receive({ ...ERROR_PAYLOAD, completesResponseId: TEXT_ID, responses: [error] });

    expect(progress()).toStrictEqual({ isLoaderVisible: false, isPending: false });
    expect(shownMessages()).toHaveLength(1);
    expect(shownMessages()).toMatchObject([{ content: error.content, id: TEXT_ID, type: RESPONSE_TYPE.TEXT_RESPONSE }]);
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

  it('adds nothing to the conversation that the visitor started during the stream', async () => {
    await startStream();
    stream('Alex worked', false);
    // what the reset leaves while the new conversation starts
    setStoreValue(messagesState, []);
    setStoreValue(buttonsState, []);

    await receive(complete({}));

    expect(getStoreValue(messagesState)).toStrictEqual([]);
    expect(getStoreValue(buttonsState)).toStrictEqual([]);
    expect(getStoreValue(isAnswerPendingState)).toBe(true);
  });

  it('completes its text alone, above the contact form that the visitor opened and fills meanwhile', async () => {
    await startStream();
    stream('Alex worked', false);
    const question = { ...(getStoreValue(messagesState) as object[])[0], id: 'question-2' };
    setStoreValue(messagesState, [...(getStoreValue(messagesState) as object[]), question]);
    setStoreValue(showInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
    const typed = { body: 'Hello', email: 'sam@example.test', name: 'Sam' };
    setStoreValue(contactInputValueState, typed);

    await receive(complete({}));

    expect(shownMessages()).toMatchObject([{ content: { text: 'Alex worked here.' } }, { id: 'question-2' }]);
    expect(getStoreValue(inputTypeState)).toMatchObject({ type: INPUT_TYPE.CONTACT_SIMPLE });
    expect(getStoreValue(contactInputValueState)).toStrictEqual(typed);
    expect(getStoreValue(buttonsState)).toStrictEqual([]);
    expect(getStoreValue(isAnswerPendingState)).toBe(true);
  });

  it('keeps the language that the visitor picks during the stream', async () => {
    await startStream();
    await act(() => i18n.changeLanguage('fr'));

    await receive(complete({}));

    expect(i18n.language).toBe('fr');
    expect(getStoreValue(buttonsState)).toMatchObject(REPLIES);
  });
});
