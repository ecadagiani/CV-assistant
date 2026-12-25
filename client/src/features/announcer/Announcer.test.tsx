import { act, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ChatMessage } from 'src/store/messages';

import { answerState, streamingMessageIdState } from 'src/store/answer';
import { messagesState } from 'src/store/messages';

import { storedLlmText, storedQuestion, storedText } from '../../../test/helpers/textMessages';
import Announcer from './Announcer';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Announcer', () => {
  it('should say an answer when it comes', () => {
    const store = createStore();
    const { container } = render(
      <Provider store={store}>
        <Announcer />
      </Provider>,
    );

    act(() => {
      store.set(messagesState, [storedText('answer', 'The harbor is open.')]);
    });

    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('The harbor is open.');
  });

  it('should say nothing of a text when it is still being written', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('answer', 'The harbor is')]);
    store.set(answerState, 'pending');
    store.set(streamingMessageIdState, 'answer');

    const { container } = render(
      <Provider store={store}>
        <Announcer />
      </Provider>,
    );

    expect(container.textContent).toBe('');
  });

  it('should not say a text again when the server repeats it', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('answer', 'The harbor is open.')]);
    render(
      <Provider store={store}>
        <Announcer />
      </Provider>,
    );
    const saidParagraph = screen.getByText('The harbor is open.');

    act(() => {
      store.set(messagesState, [storedLlmText('answer', 'The harbor is open.')]);
    });

    // a screen reader says the paragraphs that come in the page
    expect(screen.getByText('The harbor is open.')).toBe(saidParagraph);
  });

  it('should say the whole text in another paragraph when its end comes after a silence', () => {
    const store = createStore();
    store.set(messagesState, [storedLlmText('answer', 'The harbor')]);
    render(
      <Provider store={store}>
        <Announcer />
      </Provider>,
    );
    const saidParagraph = screen.getByText('The harbor');

    act(() => {
      store.set(messagesState, [storedLlmText('answer', 'The harbor is open.')]);
    });

    expect(screen.getByText('The harbor is open.')).not.toBe(saidParagraph);
  });

  it('should say that an answer is on its way when the wait is long', () => {
    const store = createStore();
    store.set(messagesState, [storedQuestion('question', 'Where is the harbor?')]);
    store.set(answerState, 'pending');
    render(
      <Provider store={store}>
        <Announcer />
      </Provider>,
    );

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.getByText('One moment.')).toBeDefined();
  });

  it('should say that no answer came when the server stays silent', () => {
    const store = createStore();
    store.set(messagesState, [storedQuestion('question', 'Where is the harbor?')]);
    store.set(answerState, 'missing');

    render(
      <Provider store={store}>
        <Announcer />
      </Provider>,
    );

    expect(screen.getByText('No answer. You can ask again.')).toBeDefined();
  });

  it('should say the other answers when one fails to render', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React reports the error
    const store = createStore();
    const brokenAnswer = { ...storedText('broken', ''), content: null, type: 'TIMELINE' } as unknown as ChatMessage;
    store.set(messagesState, [brokenAnswer, storedText('answer', 'The harbor is open.')]);

    const { container } = render(
      <Provider store={store}>
        <Announcer />
      </Provider>,
    );

    expect(container.textContent).toBe('The harbor is open.');
  });
});
