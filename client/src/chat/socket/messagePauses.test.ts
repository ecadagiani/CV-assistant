/** The time between the messages of the server, and what the visitor does meanwhile. */
import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { answerIds, textMessage } from '../../../test/helpers/openedConversation.ts';
import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { answerState } from '../../store/chat.ts';
import { connectionPhaseState } from '../../store/connection.ts';
import { messagesState } from '../../store/messages.ts';
import { onSendResponseSocket } from './onSendResponseSocket.ts';

const DATE = '2026-12-07T10:00:00.000Z';

const text = (id: string, content: string, rest: object = {}) => ({ ...textMessage(id, content), ...rest });

let visit = new AbortController();

const handle = (payload: unknown) =>
  onSendResponseSocket(getStore(), payload, { reopen: vi.fn(), restart: vi.fn(), signal: visit.signal });
const receive = (payload: unknown) => act(() => handle(payload));

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(DATE) });
  resetStore();
  visit = new AbortController();
  setStoreValue(connectionPhaseState, 'open');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the pause between two messages', () => {
  it('replaces a message at once, and spaces only the new messages after it', async () => {
    await receive({ responses: [text('m1', 'Draft')] });
    const done = handle({
      responses: [text('m1', 'Final', { noDelay: false }), text('m2', 'More', { noDelay: false })],
    });

    expect(getStoreValue(messagesState)).toMatchObject([{ content: 'Final', id: 'm1' }]);

    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(getStoreValue(messagesState)).toMatchObject([{ content: 'Final' }, { content: 'More' }]);
    await done;
  });

  it('spaces the messages by 500 ms, and the first one 500 ms after the previous message', async () => {
    await receive({ responses: [text('m0', 'Earlier')] });
    // nothing renders the store here: the pending call needs no act, only the timers do
    const done = handle({
      responses: [text('m1', 'First', { noDelay: false }), text('m2', 'Second', { noDelay: false })],
    });

    await act(() => vi.advanceTimersByTimeAsync(499));
    expect(answerIds()).toStrictEqual(['m0']);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(answerIds()).toStrictEqual(['m0', 'm1']);
    await act(() => vi.advanceTimersByTimeAsync(499));
    expect(answerIds()).toStrictEqual(['m0', 'm1']);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(answerIds()).toStrictEqual(['m0', 'm1', 'm2']);
    await done;
  });

  it('awaits the end of an answer given up as missing, once its first message comes', async () => {
    setStoreValue(answerState, 'missing');
    const done = handle({ responses: [text('m1', 'First'), text('m2', 'Second', { noDelay: false })] });
    expect(answerIds()).toStrictEqual(['m1']);
    expect(getStoreValue(answerState)).toBe('pending');

    await act(() => vi.advanceTimersByTimeAsync(500));
    await done;
    expect(getStoreValue(answerState)).toBe('none');
  });

  it('waits no longer than a pause when the clock of the server is ahead', async () => {
    await receive({ responses: [text('m0', 'Earlier', { date: '2026-12-07T11:00:00.000Z' })] });
    const done = handle({ responses: [text('m1', 'Next', { noDelay: false })] });

    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(answerIds()).toStrictEqual(['m0', 'm1']);
    await done;
  });

  it('shows the greeting at once: the pauses start with the open conversation', async () => {
    setStoreValue(connectionPhaseState, 'joining');

    const done = handle({
      responses: [text('m1', 'Hello', { noDelay: false }), text('m2', 'Ask me', { noDelay: false })],
    });

    expect(answerIds()).toStrictEqual(['m1', 'm2']);
    await done;
  });

  it('leaves the next conversation waiting for its own answer, when the first message was held', async () => {
    await receive({ responses: [text('m0', 'Earlier')] });
    const done = handle({ responses: [text('m1', 'Late', { noDelay: false })] });
    visit.abort();
    setStoreValue(answerState, 'pending');
    await act(() => vi.advanceTimersByTimeAsync(500));
    await done;

    expect(answerIds()).toStrictEqual(['m0']);
    expect(getStoreValue(answerState)).toBe('pending');
  });

  it('adds nothing more once the visitor has left the conversation, not even between two messages', async () => {
    const done = handle({
      responses: [text('m1', 'First'), text('m2', 'Second', { noDelay: false })],
    });
    visit.abort();
    await act(() => vi.advanceTimersByTimeAsync(500));
    await done;

    expect(answerIds()).toStrictEqual(['m1']);
  });
});
