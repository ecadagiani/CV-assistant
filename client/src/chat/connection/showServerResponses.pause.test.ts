import { createStore } from 'jotai';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { messagesState } from 'src/store/messages';
import { delay } from 'src/utils/delay';

import { serverText, storedText } from '../../../test/helpers/textMessages';
import { showServerResponses } from './showServerResponses';

vi.mock('src/utils/delay');

const HANDLERS = { onRestart: () => undefined, signal: new AbortController().signal };

afterEach(() => {
  vi.useRealTimers();
});

describe('showServerResponses, for the pause between two messages', () => {
  it.each([
    [500, 'has just come', '2026-12-07T10:00:00.000Z'],
    [200, 'came 300 ms ago', '2026-12-07T10:00:00.300Z'],
    [0, 'came long ago', '2026-12-07T10:05:00.000Z'],
    [500, 'has the date of a server whose clock is ahead', '2026-12-07T09:59:00.000Z'],
  ])('should wait for %s ms when the last message %s', async (expected, _case, now) => {
    vi.setSystemTime(now);
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [storedText('a1', 'One')]);

    await showServerResponses(store, { responses: [serverText('a2', 'Two')] }, HANDLERS);

    expect(delay).toHaveBeenCalledExactlyOnceWith(expected);
  });

  it('should wait for 500 ms again before the next message of the same answer', async () => {
    vi.setSystemTime('2026-12-07T10:05:00.000Z');
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [storedText('a1', 'One')]);

    await showServerResponses(store, { responses: [serverText('a2', 'Two'), serverText('a3', 'Three')] }, HANDLERS);

    expect(delay).toHaveBeenLastCalledWith(500);
  });

  it.each([
    ['the server asks for none', 'open', { ...serverText('a2', 'Two'), noDelay: true }],
    ['the message replaces one of the page', 'open', serverText('a1', 'One, edited')],
    ['the server greets the visitor', 'joining', serverText('greeting', 'Hello')],
  ] as const)('should not wait when %s', async (_case, phase, response) => {
    const store = createStore();
    store.set(connectionPhaseState, phase);
    store.set(messagesState, [storedText('a1', 'One')]);

    await showServerResponses(store, { responses: [response] }, HANDLERS);

    expect(delay).not.toHaveBeenCalled();
  });

  it('should add nothing more when the visitor leaves the conversation meanwhile', async () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    const visit = new AbortController();
    const responses = [{ ...serverText('a1', 'One'), noDelay: true }, serverText('a2', 'Two')];

    const isShown = showServerResponses(store, { responses }, { ...HANDLERS, signal: visit.signal });
    visit.abort();
    await isShown;

    expect(store.get(messagesState)).toStrictEqual([storedText('a1', 'One')]);
    expect(store.get(answerState)).toBe('pending');
  });
});
