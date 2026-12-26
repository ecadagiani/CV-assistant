import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { messagesState } from 'src/store/messages';

import Conversation from './Conversation';

vi.mock('src/chat/inputFocus');
vi.mock('src/ui/Waiting', () => ({ default: () => 'Five cells' }));
vi.mock('./tallAnswers', () => ({ Skills: vi.fn(() => 'The skills') }));

describe('useTallAnswers', () => {
  it('should show cells in place of a tall answer when its code is still to come', () => {
    const store = createStore();
    store.set(messagesState, [
      { content: [], date: new Date('2026-12-07T10:00:00.000Z'), id: 'skills', isOwn: false, type: 'SKILLS' },
    ]);

    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(screen.getByRole('log').textContent).toBe('Five cells');
  });

  it('should show a tall answer when its code is there', async () => {
    const store = createStore();
    store.set(messagesState, [
      { content: [], date: new Date('2026-12-07T10:00:00.000Z'), id: 'skills', isOwn: false, type: 'SKILLS' },
    ]);

    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(await screen.findByText('The skills')).toBeDefined();
  });
});
