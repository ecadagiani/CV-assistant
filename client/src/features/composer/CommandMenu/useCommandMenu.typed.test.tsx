import { fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { restartConversation } from 'src/chat/connection/conversation';
import { questionValueState } from 'src/store/input';

import MessageForm from '../MessageForm';

vi.mock('src/chat/connection/conversation');
vi.mock('src/chat/inputFocus', () => ({
  useFocusAfterPress: () => (press: () => void) => {
    press();
  },
  useRegisterChatInputFocus: () => vi.fn(),
}));

describe('useCommandMenu, when the visitor types a command', () => {
  it('should show every command when the visitor types a slash', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '/' } });

    expect(screen.getByRole('menu').children).toHaveLength(5);
  });

  it('should stay closed when the visitor puts a slash in front of a question', () => {
    const store = createStore();
    store.set(questionValueState, { value: 'What does Alex do?' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '/What does Alex do?' } });

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('should show the only choice that matches when the visitor names it', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/the' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '/the dark' } });

    expect(screen.getByRole('menuitemradio').textContent).toBe('Dark');
  });

  it('should name the best match in the field when the visitor types a command', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/the dark' });

    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    expect(screen.getByRole('textbox').getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('menuitemradio').id,
    );
  });

  it('should run the best match when the visitor presses Enter', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/st' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });

    expect(restartConversation).toHaveBeenCalledOnce();
  });

  it('should empty the field when a command runs', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/st' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });

    expect(screen.getByRole('textbox')).toHaveProperty('value', '');
  });

  it('should keep the slash, so that every command shows again, when the visitor makes a choice', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/the dark' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });

    expect(screen.getByRole('textbox')).toHaveProperty('value', '/');
  });

  it('should stay on the choice when it changes the language of the page', async () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/lang fr' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
    await screen.findByRole('menuitem', { name: 'Recommencer' });

    expect(screen.getByRole('textbox').getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('menuitemradio', { name: 'FR' }).id,
    );
  });

  it('should keep the text when no command has this name', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/boats' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });

    expect(screen.getByRole('textbox')).toHaveProperty('value', '/boats');
  });

  it('should leave Enter to the keyboard when the visitor composes a character', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/st' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { isComposing: true, key: 'Enter' });

    expect(restartConversation).not.toHaveBeenCalled();
  });

  it.each([' ', 'ArrowLeft'])('should leave the key "%s" to the field when the visitor types a command', (key) => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/start' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    const isLeftToField = fireEvent.keyDown(screen.getByRole('textbox'), { key });

    expect(isLeftToField).toBe(true);
  });

  it('should empty the field when the visitor presses Escape', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/start' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });

    expect(screen.getByRole('textbox')).toHaveProperty('value', '');
  });

  it('should empty the field when the visitor presses outside the bar', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/start' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.pointerDown(document.body);

    expect(screen.getByRole('textbox')).toHaveProperty('value', '');
  });

  it('should start on the last command again when the visitor types another slash', () => {
    const store = createStore();
    store.set(questionValueState, { isCommand: true, value: '/' });
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'ArrowUp' });
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });

    fireEvent.change(screen.getByRole('textbox'), { target: { value: '/' } });

    expect(screen.getByRole('textbox').getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('menuitem', { name: 'Write to Eden' }).id,
    );
  });
});
