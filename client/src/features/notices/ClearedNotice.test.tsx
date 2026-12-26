import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { holdUndo, undoRestart } from 'src/chat/connection/conversation';

import ClearedNotice from './ClearedNotice';

vi.mock('src/chat/connection/conversation');
vi.mock('src/chat/inputFocus', () => ({
  useFocusAfterPress: () => (press: () => void) => {
    press();
  },
}));

describe('ClearedNotice', () => {
  it('should give the conversation back when the visitor undoes the restart', () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <ClearedNotice conversationId="conversation-1" />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(undoRestart).toHaveBeenCalledExactlyOnceWith(store);
  });

  it('should hold the time left when the visitor points at the line', () => {
    render(
      <Provider>
        <ClearedNotice conversationId="conversation-1" />
      </Provider>,
    );

    fireEvent.pointerEnter(screen.getByText('Conversation cleared.'));

    expect(holdUndo).toHaveBeenCalledOnce();
  });

  it('should hold the time left when the focus comes to its button', () => {
    render(
      <Provider>
        <ClearedNotice conversationId="conversation-1" />
      </Provider>,
    );

    fireEvent.focus(screen.getByRole('button', { name: 'Undo' }));

    expect(holdUndo).toHaveBeenCalledOnce();
  });

  it('should let the time go on when the pointer leaves the line', () => {
    const releaseUndo = vi.fn();
    vi.mocked(holdUndo).mockReturnValue(releaseUndo);
    render(
      <Provider>
        <ClearedNotice conversationId="conversation-1" />
      </Provider>,
    );
    fireEvent.pointerEnter(screen.getByText('Conversation cleared.'));

    fireEvent.pointerLeave(screen.getByText('Conversation cleared.'));

    expect(releaseUndo).toHaveBeenCalledOnce();
  });

  it('should still hold the time when the pointer leaves the line and the focus stays in it', () => {
    const releaseUndo = vi.fn();
    vi.mocked(holdUndo).mockReturnValue(releaseUndo);
    render(
      <Provider>
        <ClearedNotice conversationId="conversation-1" />
      </Provider>,
    );
    fireEvent.focus(screen.getByRole('button', { name: 'Undo' }));
    fireEvent.pointerEnter(screen.getByText('Conversation cleared.'));

    fireEvent.pointerLeave(screen.getByText('Conversation cleared.'));

    expect(releaseUndo).not.toHaveBeenCalled();
  });

  it('should let the time go on when the notice leaves the page under the pointer', () => {
    const releaseUndo = vi.fn();
    vi.mocked(holdUndo).mockReturnValue(releaseUndo);
    const { unmount } = render(
      <Provider>
        <ClearedNotice conversationId="conversation-1" />
      </Provider>,
    );
    fireEvent.pointerEnter(screen.getByText('Conversation cleared.'));

    unmount();

    expect(releaseUndo).toHaveBeenCalledOnce();
  });

  it('should start another countdown when the visitor restarts again', () => {
    const { container, rerender } = render(
      <Provider>
        <ClearedNotice conversationId="conversation-1" />
      </Provider>,
    );
    const firstCell = container.querySelector('i');

    rerender(
      <Provider>
        <ClearedNotice conversationId="conversation-2" />
      </Provider>,
    );

    expect(container.querySelector('i')).not.toBe(firstCell);
  });
});
