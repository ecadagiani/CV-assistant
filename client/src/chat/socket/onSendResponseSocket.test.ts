import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AppStore } from '../../store/chat.ts';

import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE } from '../../constants/index.ts';
import i18n from '../../i18n/index.ts';
import { buttonsState } from '../../store/buttons.ts';
import { answerState, isChatLoaderVisibleState } from '../../store/chat.ts';
import { connectionPhaseState } from '../../store/connection.ts';
import { contactInputValueState, inputTypeState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import onSendResponseSocket from './onSendResponseSocket.ts';
import onSendStreamSocket from './onSendStreamSocket.ts';

type ServerResponse = {
  content?: unknown;
  date: string;
  id: string;
  noDelay?: boolean;
  noScroll?: boolean;
  type: string;
};

type ServerResponses = {
  buttons?: { payload: string; text: { en: string; fr: string } | string }[];
  completesResponseId?: string;
  input?: { data: Record<string, unknown>; type: string };
  keepWaiting?: boolean;
  language?: string;
  responses: ServerResponse[];
};

const DATE = '2026-12-07T10:00:00.000Z';
const text = (id: string, content: string, rest: Partial<ServerResponse> = {}): ServerResponse => ({
  content,
  date: DATE,
  id,
  noDelay: true,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
  ...rest,
});

let visit = new AbortController();
const restart = vi.fn();

const handle = (payload: unknown) =>
  onSendResponseSocket(getStore(), payload, { reopen: vi.fn(), restart, signal: visit.signal });
const receive = (response: ServerResponses) => act(() => handle(response));

beforeEach(() => {
  resetStore();
  visit = new AbortController();
  setStoreValue(connectionPhaseState, 'open');
});

describe('onSendResponseSocket', () => {
  it('adds the responses as bot messages, then enables the input and hides the loader', async () => {
    await receive({ responses: [text('m1', 'Hello'), text('m2', 'Ask me', { noScroll: true })] });

    expect(getStoreValue(messagesState)).toStrictEqual([
      { content: 'Hello', date: new Date(DATE), id: 'm1', isOwn: false, type: 'TEXT_RESPONSE' },
      { content: 'Ask me', date: new Date(DATE), id: 'm2', isOwn: false, type: 'TEXT_RESPONSE' },
    ]);
    expect(getStoreValue(answerState)).toBe('none');
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
  });

  it('keeps the input disabled and the loader visible for a waiting message', async () => {
    setStoreValue(answerState, 'pending');
    await receive({ keepWaiting: true, responses: [text('w1', 'Thinking...')] });

    expect(getStoreValue(answerState)).toBe('pending');
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(true);
  });

  it('sets the buttons, each with a unique id, and the input', async () => {
    const input = { data: { email: 'visitor@example.test' }, type: INPUT_TYPE.CONTACT_SIMPLE };
    await receive({
      buttons: [
        { payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } },
        { payload: 'degree', text: 'Degrees' },
      ],
      input,
      responses: [],
    });

    const buttons = getStoreValue(buttonsState) as { id: string; payload: string }[];
    expect(buttons.map((button) => button.payload)).toStrictEqual(['skills', 'degree']);
    expect(new Set(buttons.map((button) => button.id)).size).toBe(2);
    expect(getStoreValue(inputTypeState)).toStrictEqual(input);
    expect(getStoreValue(contactInputValueState)).toStrictEqual({ body: '', email: 'visitor@example.test', name: '' });
  });

  it('keeps the buttons and the input when the server sends none', async () => {
    const buttons = [{ id: 'button-1', payload: 'skills', text: 'Skills' }];
    setStoreValue(buttonsState, buttons);

    await receive({ responses: [text('m1', 'Hello')] });

    expect(getStoreValue(buttonsState)).toStrictEqual(buttons);
    expect(getStoreValue(inputTypeState)).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
  });

  it('replaces a message the server sends again with the same id', async () => {
    await receive({ responses: [text('m1', 'Draft')] });
    await receive({ responses: [text('m1', 'Final')] });

    expect(getStoreValue(messagesState)).toMatchObject([{ content: 'Final', id: 'm1' }]);
  });

  it('keeps the streamed text that the complete message repeats with its signs escaped: nothing scrolls for it', async () => {
    const llmText = (content: string) =>
      text('m1', '', { content: { isVerified: false, text: content }, type: RESPONSE_TYPE.LLM_RESPONSE });
    await receive({ keepWaiting: true, responses: [llmText('')] });
    onSendStreamSocket(getStore(), { content: '> Fish & `a && b`', isDone: true, messageId: 'm1' });
    const streamed = getStoreValue(messagesState);

    await receive({ completesResponseId: 'm1', responses: [llmText('&gt; Fish &amp; `a &amp;&amp; b`')] });

    expect(getStoreValue(messagesState)).toBe(streamed);
  });

  it('switches the language the server answers in', async () => {
    await receive({ language: 'fr', responses: [] });
    expect(i18n.language).toBe('fr');
  });

  it('frees the chat and changes nothing else when the payload is not usable', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setStoreValue(answerState, 'pending');

    await act(() => handle({ responses: 'none' }));

    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
    expect(getStoreValue(messagesState)).toStrictEqual([]);
    expect(getStoreValue(answerState)).toBe('none');
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
  });

  it('restarts the conversation on a RESTART response, without adding it', async () => {
    await receive({ responses: [{ date: DATE, id: 'r1', noDelay: true, type: RESPONSE_TYPE.RESTART }] });

    expect(restart).toHaveBeenCalledExactlyOnceWith(getStore());
    expect(getStoreValue(messagesState)).toStrictEqual([]);
  });

  it('restarts for good: an undo does not wait again for the answer that restarted', async () => {
    setStoreValue(answerState, 'pending');
    restart.mockImplementationOnce((store: AppStore) => {
      expect(store.get(answerState)).toBe('none');
    });
    await receive({ responses: [{ date: DATE, id: 'r1', noDelay: true, type: RESPONSE_TYPE.RESTART }] });
    expect(restart).toHaveBeenCalled();
  });
});
