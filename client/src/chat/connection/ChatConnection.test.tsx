import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import ChatConnection from './ChatConnection';
import { leaveConversation, openConversation } from './conversation';

vi.mock('./conversation');

describe('ChatConnection', () => {
  it('should open the conversation when the page shows', () => {
    const store = createStore();

    render(
      <Provider store={store}>
        <ChatConnection>The page</ChatConnection>
      </Provider>,
    );

    expect(screen.getByText('The page')).toBeDefined();
    expect(openConversation).toHaveBeenCalledExactlyOnceWith(store);
  });

  it('should leave the conversation when the page goes', () => {
    const { unmount } = render(<ChatConnection>The page</ChatConnection>);

    unmount();

    expect(leaveConversation).toHaveBeenCalledOnce();
  });
});
