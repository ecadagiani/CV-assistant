import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  beReady,
  greet,
  openGreetedConversation,
  serveConversation,
} from '../../../test/helpers/openedConversation.ts';
import { getStore, renderWithStore, setStoreValue } from '../../../test/helpers/store.tsx';
import { leaveConversation, restartConversation } from '../../chat/socket/conversation.ts';
import { UNDO_DURATION } from '../../constants/index.ts';
import { connectionPhaseState } from '../../store/connection.ts';
import Notices from './index.tsx';

vi.mock('../../services/api.ts');

const line = () => screen.getByRole('status');
const undoButton = () => screen.getByRole('button', { name: 'Undo' });
const isShown = () => line().textContent.includes('Conversation cleared.');
/** What the pointer comes to: the whole line. */
const pointedLine = () => undoButton().parentElement ?? line();
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** When each cell goes out, in ms from the moment when they are drawn: the last one first. */
const cellDelays = () => [...line().querySelectorAll('i')].map((cell) => cell.style.animationDelay);

beforeEach(async () => {
  vi.useFakeTimers();
  renderWithStore(<Notices />);
  await openGreetedConversation(getStore(), 'conversation-1');
  serveConversation('conversation-2');
  act(() => {
    restartConversation(getStore());
  });
  await wait(0);
  await beReady();
  await greet();
});

afterEach(() => {
  leaveConversation();
  vi.useRealTimers();
});

describe('the notice of a restart', () => {
  it('shows one cell for each second that is left, for five seconds', async () => {
    expect(cellDelays()).toStrictEqual(['1000ms', '2000ms', '3000ms', '4000ms', '5000ms']);
    await wait(UNDO_DURATION - 1);
    expect(isShown()).toBe(true);

    await wait(1);
    expect(isShown()).toBe(false);
  });

  it('stands still while the pointer is on it', async () => {
    await wait(3000);

    fireEvent.pointerEnter(pointedLine());
    await wait(UNDO_DURATION);
    expect(isShown()).toBe(true);

    fireEvent.pointerLeave(pointedLine());
    await wait(1999);
    expect(isShown()).toBe(true);
    await wait(1);
    expect(isShown()).toBe(false);
  });

  it('stands still while the focus is in it, with the keyboard alone and after a pointer that leaves it', async () => {
    act(() => {
      undoButton().focus();
    });
    await wait(UNDO_DURATION);
    expect(isShown()).toBe(true);

    fireEvent.pointerEnter(pointedLine());
    fireEvent.pointerLeave(pointedLine());
    await wait(UNDO_DURATION);
    expect(isShown()).toBe(true);

    act(() => {
      undoButton().blur();
    });
    await wait(UNDO_DURATION);
    expect(isShown()).toBe(false);
  });

  it('shows the time that is really left when it comes back after another notice', async () => {
    setStoreValue(connectionPhaseState, 'lost');
    expect(isShown()).toBe(false);
    await wait(2500);

    setStoreValue(connectionPhaseState, 'open');

    expect(cellDelays()).toStrictEqual(['-1500ms', '-500ms', '500ms', '1500ms', '2500ms']);
    await wait(2500);
    expect(isShown()).toBe(false);
  });
});
