import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { emitSendUserMessage } from 'src/services/socket';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { contactInputValueState, currentInputState } from 'src/store/input';
import { messagesState } from 'src/store/messages';

import ContactForm from '.';

const focusAfterPress = vi.hoisted(() =>
  vi.fn((press: () => void) => {
    press();
  }),
);

vi.mock('src/chat/inputFocus', () => ({
  useFocusAfterPress: () => focusAfterPress,
  useRegisterChatInputFocus: () => vi.fn(),
}));
vi.mock('src/services/socket');

const SENT_MESSAGE = {
  content: {
    content: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
    language: 'en',
    type: 'CONTACT_SIMPLE_SEND',
  },
  date: new Date('2026-12-07T10:00:00.000Z'),
  id: 'message',
  isOwn: true,
  type: 'USER_MESSAGE',
} as const;

describe('useContactForm', () => {
  it('should send the message without its outer spaces when the visitor presses Send', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(contactInputValueState, { body: ' Hello ', email: ' sam@example.test ', name: ' Sam ' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith({
      content: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
      language: 'en',
      type: 'CONTACT_SIMPLE_SEND',
    });
  });

  it('should send nothing when a field is missing', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(contactInputValueState, { body: '', email: 'sam@example.test', name: 'Sam' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(emitSendUserMessage).not.toHaveBeenCalled();
  });

  it.each(['Sending', 'Cancel'])('should ignore "%s" when the message is on its way', (name) => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(contactInputValueState, { body: 'Hello', email: 'sam@example.test', name: 'Sam' });
    store.set(messagesState, [SENT_MESSAGE]);
    store.set(answerState, 'pending');
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name }));

    expect(emitSendUserMessage).not.toHaveBeenCalled();
  });

  it('should send again when no confirmation came', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(contactInputValueState, { body: 'Hello', email: 'sam@example.test', name: 'Sam' });
    store.set(messagesState, [SENT_MESSAGE]);
    store.set(answerState, 'missing');
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send again' }));

    expect(emitSendUserMessage).toHaveBeenCalledOnce();
  });

  it('should tell the server when the visitor cancels', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith({
      content: {},
      language: 'en',
      type: 'CONTACT_SIMPLE_CANCEL',
    });
  });

  it('should give the question back when the visitor cancels', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(store.get(currentInputState).type).toBe('DEFAULT');
  });

  it('should give the focus its next place when the visitor cancels', () => {
    render(
      <Provider>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(focusAfterPress).toHaveBeenCalledOnce();
  });

  it('should keep the draft when the visitor cancels a message that nothing confirmed', () => {
    const store = createStore();
    store.set(contactInputValueState, { body: 'Hello', email: 'sam@example.test', name: 'Sam' });
    store.set(messagesState, [SENT_MESSAGE]);
    store.set(answerState, 'missing');
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(store.get(contactInputValueState)).toStrictEqual({ body: 'Hello', email: 'sam@example.test', name: 'Sam' });
  });

  it('should cancel when the visitor presses Escape in an empty form', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Escape' });

    expect(store.get(currentInputState).type).toBe('DEFAULT');
  });

  it('should stay open when the visitor presses Escape after they typed a text', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Sam' } });

    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Name' }), { key: 'Escape' });

    expect(store.get(currentInputState).type).toBe('CONTACT_SIMPLE');
  });
});
