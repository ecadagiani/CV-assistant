import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { answerState } from 'src/store/answer';
import { messagesState } from 'src/store/messages';
import { showAllConversationsState } from 'src/store/urlFlags';

import { storedQuestion, storedText } from '../../../test/helpers/textMessages';
import Conversation from './Conversation';

vi.mock('src/chat/inputFocus');
vi.mock('src/ui/Waiting', () => ({ default: () => 'Five cells' }));

describe('Conversation', () => {
  it('should show the title of the page when the visitor has only been greeted', () => {
    const store = createStore();
    store.set(messagesState, [storedText('greeting', 'Welcome to the harbor.')]);

    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Eden Cadagiani' })).toBeDefined();
  });

  it('should take the title away when the visitor has asked something', () => {
    const store = createStore();
    store.set(messagesState, [storedQuestion('question', 'Where is the harbor?')]);

    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('should show cells when the conversation is still opening', () => {
    render(
      <Provider>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(screen.getByRole('log').textContent).toBe('Five cells');
  });

  it('should show cells in the last exchange alone when its answer is on its way', () => {
    const store = createStore();
    store.set(messagesState, [storedQuestion('1', 'Where is the harbor?'), storedQuestion('2', 'When does it open?')]);
    store.set(answerState, 'pending');

    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(screen.getByText('Five cells')).toBe(screen.getByRole('group', { name: 'You: When does it open?' }));
  });

  it('should leave it to the announcer to speak when an answer comes', () => {
    render(
      <Provider>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(screen.getByRole('log').getAttribute('aria-live')).toBe('off');
  });

  it('should give the last exchange to the page when there are several', () => {
    const currentExchangeRef = createRef<HTMLElement>();
    const store = createStore();
    store.set(messagesState, [storedQuestion('1', 'Where is the harbor?'), storedQuestion('2', 'When does it open?')]);

    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={currentExchangeRef} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(currentExchangeRef.current).toBe(screen.getByRole('group', { name: 'You: When does it open?' }));
  });

  it('should mark the start of each conversation but the first when the page shows them all', () => {
    const store = createStore();
    store.set(showAllConversationsState, true);
    store.set(messagesState, [
      {
        content: { type: 'INITIATE' },
        date: new Date(2026, 11, 7, 10, 30),
        id: '1',
        isOwn: true,
        type: 'USER_MESSAGE',
      },
      storedText('2', 'Welcome to the harbor.'),
      { content: { type: 'INITIATE' }, date: new Date(2026, 11, 8, 9, 5), id: '3', isOwn: true, type: 'USER_MESSAGE' },
      storedText('4', 'Welcome back.'),
      storedQuestion('5', 'Where is the harbor?'),
    ]);

    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(screen.getAllByRole('separator').map(({ textContent }) => textContent)).toStrictEqual([
      'December 8, 2026, 9:05 AM',
    ]);
  });

  it('should mark no start when the page shows the last conversation alone', () => {
    const store = createStore();
    store.set(messagesState, [
      {
        content: { type: 'INITIATE' },
        date: new Date(2026, 11, 7, 10, 30),
        id: '1',
        isOwn: true,
        type: 'USER_MESSAGE',
      },
      storedText('2', 'Welcome to the harbor.'),
      { content: { type: 'INITIATE' }, date: new Date(2026, 11, 8, 9, 5), id: '3', isOwn: true, type: 'USER_MESSAGE' },
      storedText('4', 'Welcome back.'),
    ]);

    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(screen.queryByRole('separator')).toBeNull();
  });
});
