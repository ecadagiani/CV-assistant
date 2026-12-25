import { act, fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { contactInputValueState, currentInputState } from 'src/store/input';

import ContactForm from '.';

vi.mock('src/chat/inputFocus', () => ({ useFocusAfterPress: vi.fn(), useRegisterChatInputFocus: () => vi.fn() }));
vi.mock('src/hooks/useMediaQuery');

describe('useContactFormFocus', () => {
  it('should focus the first empty field when the form opens and the visitor has a mouse', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    const store = createStore();
    store.set(contactInputValueState, { body: '', email: '', name: 'Sam' });

    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Email address' }));
  });

  it('should focus the message when the form opens with nothing left to fill', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    const store = createStore();
    store.set(contactInputValueState, { body: 'Hello', email: 'sam@example.test', name: 'Sam' });

    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Message' }));
  });

  it('should not open the keyboard when the form opens on a touch screen', () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);

    render(
      <Provider>
        <ContactForm />
      </Provider>,
    );

    expect(document.activeElement).toBe(document.body);
  });

  it('should focus the first wrong field when the visitor sends too early', () => {
    const store = createStore();
    store.set(contactInputValueState, { body: '', email: 'sam@example', name: 'Sam' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Email address' }));
  });

  it('should focus the address when the server refuses it', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    const store = createStore();
    store.set(contactInputValueState, { body: 'Hello', email: 'sam@example.test', name: 'Sam' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );
    screen.getByRole('button', { name: 'Send' }).focus();

    act(() => {
      store.set(currentInputState, {
        data: { email: 'sam@example.test' },
        refusedField: 'email',
        type: 'CONTACT_SIMPLE',
      });
    });

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Email address' }));
  });

  it('should leave the visitor in the field that they correct when the refusal comes late', () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    const store = createStore();
    store.set(contactInputValueState, { body: 'Hello', email: 'sam@example.test', name: 'Sam' });
    render(
      <Provider store={store}>
        <ContactForm />
      </Provider>,
    );
    screen.getByRole('textbox', { name: 'Name' }).focus();

    act(() => {
      store.set(currentInputState, {
        data: { email: 'sam@example.test' },
        refusedField: 'email',
        type: 'CONTACT_SIMPLE',
      });
    });

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Name' }));
  });
});
