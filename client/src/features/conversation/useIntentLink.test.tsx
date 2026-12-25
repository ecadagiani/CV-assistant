import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { emitSendUserMessage } from 'src/services/socket';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { contactInputValueState, currentInputState, questionValueState } from 'src/store/input';
import { messagesState } from 'src/store/messages';
import { isReadOnlyState } from 'src/store/urlFlags';

import { storedText } from '../../../test/helpers/textMessages';
import Conversation from './Conversation';

const focusChatInput = vi.hoisted(() => vi.fn());

vi.mock('src/chat/inputFocus', () => ({ useChatInputFocus: () => focusChatInput }));
vi.mock('src/services/socket');

describe('useIntentLink', () => {
  it('should send the text of a link when the visitor presses it', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [
      storedText('text', 'See :intent-link[the boats]{input="Show the boats" payload=boats}.'),
    ]);
    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'the boats' }));

    expect(emitSendUserMessage).toHaveBeenCalledWith({
      content: { payload: 'boats', text: 'Show the boats' },
      language: 'en',
      type: 'DEFAULT',
    });
  });

  it('should empty the question field when a link is sent', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(questionValueState, { value: 'Where is' });
    store.set(messagesState, [
      storedText('text', 'See :intent-link[the boats]{input="Show the boats" payload=boats}.'),
    ]);
    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'the boats' }));

    expect(store.get(questionValueState).value).toBe('');
  });

  it('should close the contact form when the visitor presses a link', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });
    store.set(messagesState, [
      storedText('text', 'See :intent-link[the boats]{input="Show the boats" payload=boats}.'),
    ]);
    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'the boats' }));

    expect(store.get(currentInputState).type).toBe('DEFAULT');
  });

  it('should keep the draft of the contact form when a link closes it', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });
    store.set(contactInputValueState, { body: 'Hello', email: 'sam@example.test', name: 'Sam' });
    store.set(messagesState, [
      storedText('text', 'See :intent-link[the boats]{input="Show the boats" payload=boats}.'),
    ]);
    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'the boats' }));

    expect(store.get(contactInputValueState)).toStrictEqual({ body: 'Hello', email: 'sam@example.test', name: 'Sam' });
  });

  it('should put the text of a link in the question field when the link asks for it', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [
      storedText('text', 'See :intent-link[the boats]{input="Show the boats" payload=boats autoSend=false}.'),
    ]);
    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'the boats' }));

    expect(store.get(questionValueState)).toStrictEqual({ payload: 'boats', value: 'Show the boats' });
  });

  it('should put the text of a link in the question field when an answer is on its way', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    store.set(messagesState, [
      storedText('text', 'See :intent-link[the boats]{input="Show the boats" payload=boats}.'),
    ]);
    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'the boats' }));

    expect(store.get(questionValueState)).toStrictEqual({ payload: 'boats', value: 'Show the boats' });
  });

  it('should give the focus to the question field when a link fills it', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(messagesState, [
      storedText('text', 'See :intent-link[the boats]{input="Show the boats" payload=boats autoSend=false}.'),
    ]);
    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'the boats' }));

    expect(focusChatInput).toHaveBeenCalledOnce();
  });

  it('should show a link as plain text when the conversation is read-only', () => {
    const store = createStore();
    store.set(isReadOnlyState, true);
    store.set(messagesState, [
      storedText('text', 'See :intent-link[the boats]{input="Show the boats" payload=boats}.'),
    ]);

    render(
      <Provider store={store}>
        <Conversation currentExchangeRef={null} ref={null} welcomeSlotRef={null} />
      </Provider>,
    );

    expect(screen.getByText('See the boats.')).toBeDefined();
  });
});
