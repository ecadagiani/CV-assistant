import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE } from '../../constants/index.ts';
import i18n from '../../i18n/index.ts';
import { EVENT_CHAT_RECEIVE_MESSAGE } from '../../services/event.ts';
import { buttonsState } from '../../store/buttons.ts';
import { isAnswerPendingState, isChatLoaderVisibleState } from '../../store/chat.ts';
import { contactInputValueState, inputTypeState } from '../../store/input.ts';
import { messagesState } from '../../store/messages.ts';
import onSendResponseSocket from './onSendResponseSocket.ts';
import resetSocket from './resetSocket.ts';

vi.mock('./resetSocket.ts', () => ({ default: vi.fn() }));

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

const receive = (response: ServerResponses) => act(() => onSendResponseSocket(getStore(), response));

beforeEach(() => {
  resetStore();
});

describe('onSendResponseSocket', () => {
  it('adds the responses as bot messages, then enables the input and hides the loader', async () => {
    await receive({ responses: [text('m1', 'Hello'), text('m2', 'Ask me', { noScroll: true })] });

    expect(getStoreValue(messagesState)).toStrictEqual([
      { content: 'Hello', date: new Date(DATE), id: 'm1', isOwn: false, noScroll: false, type: 'TEXT_RESPONSE' },
      { content: 'Ask me', date: new Date(DATE), id: 'm2', isOwn: false, noScroll: true, type: 'TEXT_RESPONSE' },
    ]);
    expect(getStoreValue(isAnswerPendingState)).toBe(false);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
  });

  it('keeps the input disabled and the loader visible for a waiting message', async () => {
    await receive({ keepWaiting: true, responses: [text('w1', 'Thinking...')] });

    expect(getStoreValue(isAnswerPendingState)).toBe(true);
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

  it('replaces a message at once, and spaces only the new messages after it', async () => {
    vi.useFakeTimers({ now: new Date(DATE) });
    try {
      await receive({ responses: [text('m1', 'Draft')] });
      const onReceive = vi.fn();
      window.addEventListener(EVENT_CHAT_RECEIVE_MESSAGE, onReceive);
      const done = onSendResponseSocket(getStore(), {
        responses: [text('m1', 'Final', { noDelay: false }), text('m2', 'More', { noDelay: false })],
      });
      window.removeEventListener(EVENT_CHAT_RECEIVE_MESSAGE, onReceive);

      expect(getStoreValue(messagesState)).toMatchObject([{ content: 'Final', id: 'm1' }]);
      // the 3D scene adds a ball for each message: only the new one counts
      expect((onReceive.mock.calls[0]?.[0] as CustomEvent).detail).toMatchObject({ responses: [{ id: 'm2' }] });

      await act(() => vi.advanceTimersByTimeAsync(500));
      expect(getStoreValue(messagesState)).toMatchObject([{ content: 'Final' }, { content: 'More' }]);
      await done;
    } finally {
      vi.useRealTimers();
    }
  });

  it('switches the language the server answers in', async () => {
    await receive({ language: 'fr', responses: [] });
    expect(i18n.language).toBe('fr');
  });

  it('dispatches the response to the window, for the 3D scene', async () => {
    const listener = vi.fn();
    window.addEventListener(EVENT_CHAT_RECEIVE_MESSAGE, listener);
    const response = { responses: [text('m1', 'Hello')] };

    await receive(response);

    window.removeEventListener(EVENT_CHAT_RECEIVE_MESSAGE, listener);
    expect(listener).toHaveBeenCalledOnce();
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toStrictEqual(response);
  });

  it('frees the chat and changes nothing else when the payload is not usable', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setStoreValue(isAnswerPendingState, true);

    await act(() => onSendResponseSocket(getStore(), { responses: 'none' }));

    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
    expect(getStoreValue(messagesState)).toStrictEqual([]);
    expect(getStoreValue(isAnswerPendingState)).toBe(false);
    expect(getStoreValue(isChatLoaderVisibleState)).toBe(false);
  });

  it('restarts the conversation on a RESTART response, without adding it', async () => {
    await receive({ responses: [{ date: DATE, id: 'r1', noDelay: true, type: RESPONSE_TYPE.RESTART }] });

    expect(resetSocket).toHaveBeenCalledExactlyOnceWith(getStore());
    expect(getStoreValue(messagesState)).toStrictEqual([]);
  });

  it('spaces the messages by 500 ms, and the first one 500 ms after the previous message', async () => {
    vi.useFakeTimers({ now: new Date(DATE) });
    try {
      await receive({ responses: [text('m0', 'Earlier')] });
      // nothing renders the store here: the pending call needs no act, only the timers do
      const done = onSendResponseSocket(getStore(), {
        responses: [text('m1', 'First', { noDelay: false }), text('m2', 'Second', { noDelay: false })],
      });
      const ids = () => (getStoreValue(messagesState) as { id: string }[]).map((message) => message.id);

      await act(() => vi.advanceTimersByTimeAsync(499));
      expect(ids()).toStrictEqual(['m0']);
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(ids()).toStrictEqual(['m0', 'm1']);
      await act(() => vi.advanceTimersByTimeAsync(500));
      expect(ids()).toStrictEqual(['m0', 'm1', 'm2']);
      await done;
    } finally {
      vi.useRealTimers();
    }
  });
});
