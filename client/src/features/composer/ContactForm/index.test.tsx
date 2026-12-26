import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { answerState } from 'src/store/answer';
import { contactInputValueState, currentInputState } from 'src/store/input';
import { messagesState } from 'src/store/messages';

import ContactForm from '.';

vi.mock('src/chat/inputFocus', () => ({ useFocusAfterPress: vi.fn(), useRegisterChatInputFocus: () => vi.fn() }));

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

describe('ContactForm', () => {
  it('should have the name of its title when it opens', () => {
    render(
      <Provider>
        <ContactForm />
      </Provider>,
    );

    expect(screen.getByRole('form', { name: 'Write to Eden' })).toBeDefined();
  });

  it.each([
    { autocomplete: 'name', label: 'Name' },
    { autocomplete: 'email', label: 'Email address' },
  ])('should let the browser fill the field when it is "$label"', ({ autocomplete, label }) => {
    render(
      <Provider>
        <ContactForm />
      </Provider>,
    );

    expect(screen.getByRole('textbox', { name: label }).getAttribute('autocomplete')).toBe(autocomplete);
  });

  it.each(['Name', 'Email address', 'Message'])('should say that the field is required when it is "%s"', (label) => {
    render(
      <Provider>
        <ContactForm />
      </Provider>,
    );

    expect(screen.getByRole('textbox', { name: label })).toHaveProperty('required', true);
  });

  it('should say what is missing when the visitor sends too early', () => {
    const store = createStore();
    store.set(contactInputValueState, { body: '', email: 'sam@example.test', name: '' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(screen.getAllByRole('alert').map(({ textContent }) => textContent)).toStrictEqual([
      '× Enter your name.',
      '× Write your message.',
    ]);
  });

  it('should describe a field by its error when it is wrong', () => {
    render(
      <Provider>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(
      screen.getByRole('textbox', { description: 'Enter your name.', name: 'Name' }).getAttribute('aria-invalid'),
    ).toBe('true');
  });

  it('should check the address when the visitor leaves its field', () => {
    const store = createStore();
    store.set(contactInputValueState, { body: '', email: 'sam@example', name: '' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.blur(screen.getByRole('textbox', { name: 'Email address' }));

    expect(screen.getByRole('alert').textContent).toBe('× This address is not valid. Example: name@domain.com');
  });

  it('should show no error on the address being typed when the visitor had left the field empty', () => {
    render(
      <Provider>
        <ContactForm />
      </Provider>,
    );
    fireEvent.blur(screen.getByRole('textbox', { name: 'Email address' }));

    fireEvent.change(screen.getByRole('textbox', { name: 'Email address' }), { target: { value: 'sam@example' } });

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('should say that the address is not accepted when the server refuses it', () => {
    const store = createStore();
    store.set(contactInputValueState, { body: 'Hello', email: 'sam@example.test', name: 'Sam' });
    store.set(currentInputState, {
      data: { email: 'sam@example.test' },
      refusedField: 'email',
      type: 'CONTACT_SIMPLE',
    });

    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    expect(screen.getByRole('alert').textContent).toBe('× This address is not accepted. Enter another one.');
  });

  it('should forget the refusal when the visitor corrects the address', () => {
    const store = createStore();
    store.set(contactInputValueState, { body: 'Hello', email: 'sam@example.test', name: 'Sam' });
    store.set(currentInputState, {
      data: { email: 'sam@example.test' },
      refusedField: 'email',
      type: 'CONTACT_SIMPLE',
    });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'Email address' }), { target: { value: 'sam@example.org' } });

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each(['Name', 'Email address', 'Message'])('should freeze "%s" when the message is on its way', (label) => {
    const store = createStore();
    store.set(messagesState, [SENT_MESSAGE]);
    store.set(answerState, 'pending');

    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    expect(screen.getByRole('textbox', { name: label })).toHaveProperty('readOnly', true);
  });

  it('should say that the fields are kept when no confirmation comes', () => {
    const store = createStore();
    store.set(messagesState, [SENT_MESSAGE]);
    store.set(answerState, 'missing');

    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    expect(screen.getByRole('alert').textContent).toBe('× No confirmation of sending. Your fields are kept.');
  });
});
