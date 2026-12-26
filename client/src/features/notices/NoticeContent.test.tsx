import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { openConversation } from 'src/chat/connection/conversation';
import { currentInputState } from 'src/store/input';

import NoticeContent from './NoticeContent';

vi.mock('src/chat/connection/conversation');
vi.mock('src/chat/inputFocus', () => ({
  useFocusAfterPress: () => (press: () => void) => {
    press();
  },
}));

describe('NoticeContent', () => {
  it.each([
    { notice: { charactersLeft: 40, type: 'charactersLeft' }, said: '40 characters left.' },
    { notice: { charactersLeft: 1, type: 'charactersLeft' }, said: '1 character left.' },
    { notice: { charactersLeft: 0, type: 'charactersLeft' }, said: 'Limit reached: 256 characters.' },
    { notice: { type: 'lost' }, said: 'Connection lost. Restoring it.' },
    { notice: { type: 'slow' }, said: 'The conversation is slow to open.' },
    { notice: { type: 'textKept' }, said: 'An answer is on its way. Your text is kept.' },
  ] as const)('should say "$said" when the notice is $notice', ({ notice, said }) => {
    const { container } = render(
      <Provider>
        <NoticeContent notice={notice} />
      </Provider>,
    );

    expect(container.textContent).toBe(said);
  });

  it('should open the contact form again when the visitor resumes their draft', () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <NoticeContent notice={{ type: 'draftKept' }} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));

    expect(store.get(currentInputState).type).toBe('CONTACT_SIMPLE');
  });

  it('should open the conversation when the visitor tries again after a failure', () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <NoticeContent notice={{ type: 'failed' }} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(openConversation).toHaveBeenCalledExactlyOnceWith(store);
  });

  it('should offer to undo when a restart took a conversation away', () => {
    render(
      <Provider>
        <NoticeContent notice={{ conversationId: 'conversation-1', type: 'cleared' }} />
      </Provider>,
    );

    expect(screen.getByRole('button', { name: 'Undo' })).toBeDefined();
  });
});
