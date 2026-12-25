import { act, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';

import MessageForm from '.';

vi.mock('src/chat/inputFocus', () => ({ useFocusAfterPress: vi.fn(), useRegisterChatInputFocus: () => vi.fn() }));
vi.mock('src/hooks/useMediaQuery');

describe('useQuestionFieldFocus', () => {
  it('should focus the question when it comes on the page and the visitor has a mouse', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);

    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );

    expect(document.activeElement).toBe(screen.getByRole('textbox'));
  });

  it('should not open the keyboard when the visitor has a touch screen', () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);

    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );

    expect(document.activeElement).toBe(document.body);
  });

  it('should focus the question when the answer comes and the visitor does nothing else', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );
    screen.getByRole('textbox').blur();

    act(() => {
      store.set(answerState, 'none');
    });

    expect(document.activeElement).toBe(screen.getByRole('textbox'));
  });

  it('should leave the focus where it is when the answer comes and the visitor is on a link', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    render(
      <Provider store={store}>
        <a href="/tides.pdf">The tides</a>
        <MessageForm />
      </Provider>,
    );
    screen.getByRole('link').focus();

    act(() => {
      store.set(answerState, 'none');
    });

    expect(document.activeElement).toBe(screen.getByRole('link'));
  });

  it('should not take the focus when the answer comes and the visitor selects a text', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    render(
      <Provider store={store}>
        <p>The harbor is open.</p>
        <MessageForm />
      </Provider>,
    );
    screen.getByRole('textbox').blur();
    document.getSelection()?.selectAllChildren(screen.getByText('The harbor is open.'));

    act(() => {
      store.set(answerState, 'none');
    });

    expect(document.activeElement).toBe(document.body);
  });
});
