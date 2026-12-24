import { act, renderHook } from '@testing-library/react';
import { Provider } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { leaveConversation } from 'src/chat/connection/conversation';
import { useConversationActions } from 'src/chat/connection/useConversationActions';
import { INPUT_TYPE, UNDO_DURATION } from 'src/constants';
import { postStart } from 'src/services/api';
import { answerState } from 'src/store/answer';
import { connectionState } from 'src/store/connection';
import { conversationState, EMPTY_CONVERSATION, undoableConversationState } from 'src/store/conversation';
import { conversationIdState } from 'src/store/identity';
import { contactInputValueState, currentInputState, questionValueState } from 'src/store/input';
import { messagesState } from 'src/store/messages';
import { repliesState } from 'src/store/replies';

import type { UndoRestart } from './useUndoRestart';

import { fakeSocket } from '../../../test/helpers/fakeSocket';
import {
  beReady,
  greet,
  openGreetedConversation,
  serveConversation,
  textPayload,
} from '../../../test/helpers/openedConversation';
import { getStore, getStoreValue, resetStore, setStoreValue } from '../../../test/helpers/store';
import { useUndoRestart } from './useUndoRestart';

vi.mock('src/services/api');

const isUndoable = () => getStoreValue(undoableConversationState) !== null;
const shownIds = () => (getStoreValue(messagesState) as { id: string }[]).map(({ id }) => id);

const renderRestart = () =>
  renderHook(() => ({ restart: useConversationActions().restart, ...useUndoRestart() }), {
    wrapper: ({ children }) => <Provider store={getStore()}>{children}</Provider>,
  });

const press = (action: () => void) =>
  act(async () => {
    action();
    await vi.advanceTimersByTimeAsync(0);
  });

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** What the notice of the undo does when the visitor comes to it, and when they leave it. */
const hold = ({ setUndoHeld }: Pick<UndoRestart, 'setUndoHeld'>, isHeld: boolean) => {
  act(() => {
    setUndoHeld(isHeld);
  });
};

/** The visitor starts another conversation, and the server greets them there. */
async function restartAnswered({ restart }: { restart: () => void }): Promise<void> {
  serveConversation('conversation-2');
  await press(restart);
  await beReady();
  await greet();
}

beforeEach(async () => {
  vi.useFakeTimers();
  resetStore();
  await openGreetedConversation(getStore(), 'conversation-1');
  setStoreValue(repliesState, [{ id: 'button-1', payload: 'skills', text: 'Skills' }]);
  setStoreValue(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
  setStoreValue(contactInputValueState, { body: 'Hello', email: '', name: 'Sam' });
  setStoreValue(questionValueState, { value: 'What did Alex' });
});

afterEach(() => {
  leaveConversation();
  vi.useRealTimers();
});

describe('restart', () => {
  it('empties the page at once, then opens another conversation of the same visitor', async () => {
    const { result } = renderRestart();
    serveConversation('conversation-2');
    // the silence of the last conversation: the new one is not slow for that
    setStoreValue(answerState, 'missing');

    act(result.current.restart);
    expect(getStoreValue(conversationState)).toStrictEqual(EMPTY_CONVERSATION);
    expect(getStoreValue(connectionState)).toBe('opening');
    await wait(0);

    await beReady();
    await greet();
    expect(vi.mocked(postStart).mock.lastCall?.[0]).toMatchObject({ conversationId: null, userId: 'user-1' });
    expect(fakeSocket.auth).toStrictEqual({ conversationId: 'conversation-2', userId: 'user-1' });
    expect(getStoreValue(connectionState)).toBe('open');
  });

  it('lets nothing of the last conversation in, not even an answer that had started to arrive', async () => {
    const { result } = renderRestart();
    const [late] = textPayload('late', 'Alex worked here.').responses;
    act(() => {
      // held for the pause between two messages
      void fakeSocket.receive('send_responses', { responses: [{ ...late, date: new Date(), noDelay: false }] });
    });
    serveConversation('conversation-2');

    await press(result.current.restart);
    await wait(1000);

    expect(shownIds()).toStrictEqual([]);
  });
});

describe('undo', () => {
  it('gives the page back as it was, on its own connection', async () => {
    const { result } = renderRestart();
    const left = getStore().get(conversationState);
    await restartAnswered(result.current);
    expect(isUndoable()).toBe(true);

    await press(result.current.undo);

    expect(getStoreValue(conversationState)).toStrictEqual({
      ...left,
      // nothing announces them as new messages
      messages: left.messages.map((message) => ({ ...message, isPast: true })),
    });
    expect(isUndoable()).toBe(false);
    expect(fakeSocket.auth).toStrictEqual({ conversationId: 'conversation-1', userId: 'user-1' });

    fakeSocket.emitted = [];
    await beReady();
    expect(getStoreValue(connectionState)).toBe('open');
    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it('lets nothing of the new conversation in, not even the one that has not opened yet', async () => {
    const { result } = renderRestart();
    const start = Promise.withResolvers<unknown>();
    vi.mocked(postStart).mockReturnValue(start.promise);
    await press(result.current.restart);

    await press(result.current.undo);
    start.resolve({ conversationId: 'conversation-2', responses: [], userId: 'user-1' });
    await wait(0);

    expect(getStoreValue(conversationIdState)).toBe('conversation-1');
    expect(shownIds()).toStrictEqual(['greeting']);
    expect(fakeSocket.auth).toStrictEqual({ conversationId: 'conversation-1', userId: 'user-1' });
  });

  it('gives back the conversation, not the empty page of a second press', async () => {
    const { result } = renderRestart();
    serveConversation('conversation-2');
    await press(result.current.restart);
    expect(getStoreValue(conversationIdState)).toBe('conversation-2');
    // before the greeting
    await press(result.current.restart);

    await press(result.current.undo);

    expect(getStoreValue(conversationIdState)).toBe('conversation-1');
    expect(shownIds()).toStrictEqual(['greeting']);
  });
});

describe('the time to undo', () => {
  /** Lets the time to undo end. Resolves with how long it was, in ms. */
  async function measureTimeLeft(): Promise<number> {
    const startedAt = Date.now();
    let timeLeft = NaN;
    const unsubscribe = getStore().sub(undoableConversationState, () => {
      timeLeft = Date.now() - startedAt;
    });
    await wait(UNDO_DURATION * 2);
    unsubscribe();
    return timeLeft;
  }

  it('is 5 seconds after the last restart', async () => {
    const { result } = renderRestart();
    await restartAnswered(result.current);
    await wait(UNDO_DURATION - 1);
    expect(isUndoable()).toBe(true);

    serveConversation('conversation-3');
    await press(result.current.restart);
    expect(await measureTimeLeft()).toBe(UNDO_DURATION);

    expect(isUndoable()).toBe(false);
    act(result.current.undo);
    expect(getStoreValue(conversationIdState)).toBe('conversation-3');
  });

  it('stands still while it is held, then goes on with what was left', async () => {
    const { result } = renderRestart();
    await restartAnswered(result.current);
    await wait(3000);

    hold(result.current, true);
    expect(result.current.isUndoHeld).toBe(true);
    await wait(UNDO_DURATION);
    expect(isUndoable()).toBe(true);

    hold(result.current, false);
    expect(await measureTimeLeft()).toBe(UNDO_DURATION - 3000);
  });

  it('is whole again after a restart while it is held, and still stands', async () => {
    const { result } = renderRestart();
    await restartAnswered(result.current);
    await wait(3000);
    hold(result.current, true);

    serveConversation('conversation-3');
    await press(result.current.restart);
    await wait(UNDO_DURATION);

    hold(result.current, false);
    expect(await measureTimeLeft()).toBe(UNDO_DURATION);
  });

  it('goes on when what held it leaves the page', async () => {
    const { result, unmount } = renderRestart();
    await restartAnswered(result.current);
    await wait(3000);
    hold(result.current, true);

    unmount();

    expect(await measureTimeLeft()).toBe(UNDO_DURATION - 3000);
  });

  it('is whole, and runs, in the restart that follows an undo while it was held', async () => {
    const { result } = renderRestart();
    await restartAnswered(result.current);
    await wait(3000);
    hold(result.current, true);

    await press(result.current.undo);
    expect(result.current.isUndoHeld).toBe(false);
    await press(result.current.restart);

    expect(await measureTimeLeft()).toBe(UNDO_DURATION);
  });
});
