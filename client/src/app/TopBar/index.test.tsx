import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it } from 'vitest';

import { messagesState } from 'src/store/messages';

import TopBar from '.';
import { storedQuestion, storedText } from '../../../test/helpers/textMessages';

describe('TopBar', () => {
  it('should leave the name to the welcome when the visitor has asked nothing', () => {
    const store = createStore();
    store.set(messagesState, [storedText('greeting', 'Hello, I am the assistant of Alex.')]);

    render(
      <Provider store={store}>
        <TopBar />
      </Provider>,
    );

    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('should show the name when the visitor has asked a question', () => {
    const store = createStore();
    store.set(messagesState, [storedQuestion('question', 'What did Alex build?')]);

    render(
      <Provider store={store}>
        <TopBar />
      </Provider>,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Eden Cadagiani');
  });
});
