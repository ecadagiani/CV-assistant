import { act } from '@testing-library/react';
import { getRecoil } from 'recoil-nexus';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { INPUT_TYPE, RESPONSE_TYPE } from '../../constants/index.js';
import i18n from '../../i18n/index.js';
import { EVENT_CHAT_RECEIVE_MESSAGE } from '../../services/event.js';
import { buttonsState } from '../../store/buttons.js';
import { isChatLoaderVisibleState, isInputDisabledState } from '../../store/chat.js';
import { inputTypeState } from '../../store/input.js';
import { messagesState } from '../../store/messages.js';
import onSendResponseSocketJs from './onSendResponseSocket.js';
import resetSocket from './resetSocket.js';

vi.mock('./resetSocket.js', () => ({ default: vi.fn() }));

interface ServerResponse {
  content?: unknown;
  date: string;
  id: string;
  noDelay?: boolean;
  noScroll?: boolean;
  type: string;
}

interface ServerResponses {
  buttons?: { payload: string; text: { en: string; fr: string } | string }[];
  input?: { data: Record<string, unknown>; type: string };
  keepWaiting?: boolean;
  language?: string;
  responses: ServerResponse[];
}

const onSendResponseSocket = onSendResponseSocketJs as unknown as (response: ServerResponses) => Promise<void>;

const DATE = '2026-12-07T10:00:00.000Z';
const text = (id: string, content: string, rest: Partial<ServerResponse> = {}): ServerResponse => ({
  content,
  date: DATE,
  id,
  noDelay: true,
  type: RESPONSE_TYPE.TEXT_RESPONSE,
  ...rest,
});

const receive = (response: ServerResponses) => act(() => onSendResponseSocket(response));

beforeEach(() => {
  renderWithStore();
});

describe('onSendResponseSocket', () => {
  it('adds the responses as bot messages, then enables the input and hides the loader', async () => {
    await receive({ responses: [text('m1', 'Hello'), text('m2', 'Ask me', { noScroll: true })] });

    expect(getRecoil(messagesState)).toStrictEqual([
      { content: 'Hello', date: new Date(DATE), id: 'm1', isOwn: false, noScroll: false, type: 'TEXT_RESPONSE' },
      { content: 'Ask me', date: new Date(DATE), id: 'm2', isOwn: false, noScroll: true, type: 'TEXT_RESPONSE' },
    ]);
    expect(getRecoil(isInputDisabledState)).toBe(false);
    expect(getRecoil(isChatLoaderVisibleState)).toBe(false);
  });

  it('keeps the input disabled and the loader visible for a waiting message', async () => {
    await receive({ keepWaiting: true, responses: [text('w1', 'Thinking...')] });

    expect(getRecoil(isInputDisabledState)).toBe(true);
    expect(getRecoil(isChatLoaderVisibleState)).toBe(true);
  });

  it('sets the buttons, each with a unique id, and the input', async () => {
    const input = { data: { email: 'visitor@example.test' }, type: INPUT_TYPE.CONTACT_SIMPLE };
    await receive({
      buttons: [
        { payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } },
        { payload: 'joke', text: 'A joke' },
      ],
      input,
      responses: [],
    });

    const buttons = getRecoil(buttonsState) as { id: string; payload: string }[];
    expect(buttons.map((button) => button.payload)).toStrictEqual(['skills', 'joke']);
    expect(new Set(buttons.map((button) => button.id)).size).toBe(2);
    expect(getRecoil(inputTypeState)).toStrictEqual(input);
  });

  it('keeps the buttons and the input when the server sends none', async () => {
    const buttons = [{ id: 'button-1', payload: 'skills', text: 'Skills' }];
    setStoreValue(buttonsState, buttons);

    await receive({ responses: [text('m1', 'Hello')] });

    expect(getRecoil(buttonsState)).toStrictEqual(buttons);
    expect(getRecoil(inputTypeState)).toStrictEqual({ data: {}, type: INPUT_TYPE.DEFAULT });
  });

  it('replaces a message the server sends again with the same id', async () => {
    await receive({ responses: [text('m1', 'Draft')] });
    await receive({ responses: [text('m1', 'Final')] });

    expect(getRecoil(messagesState)).toMatchObject([{ content: 'Final', id: 'm1' }]);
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
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toBe(response);
  });

  it('restarts the conversation on a RESTART response, without adding it', async () => {
    await receive({ responses: [{ date: DATE, id: 'r1', noDelay: true, type: RESPONSE_TYPE.RESTART }] });

    expect(resetSocket).toHaveBeenCalledOnce();
    expect(getRecoil(messagesState)).toStrictEqual([]);
  });

  it('spaces the messages by 500 ms, and the first one 500 ms after the previous message', async () => {
    vi.useFakeTimers({ now: new Date(DATE) });
    try {
      await receive({ responses: [text('m0', 'Earlier')] });
      // nothing renders the store here: the pending call needs no act, only the timers do
      const done = onSendResponseSocket({
        responses: [text('m1', 'First', { noDelay: false }), text('m2', 'Second', { noDelay: false })],
      });
      const ids = () => (getRecoil(messagesState) as { id: string }[]).map((message) => message.id);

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
