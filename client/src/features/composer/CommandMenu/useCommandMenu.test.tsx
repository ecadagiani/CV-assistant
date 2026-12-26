import { act, fireEvent, render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { restartConversation } from 'src/chat/connection/conversation';
import { connectionPhaseState } from 'src/store/connection';

import MessageForm from '../MessageForm';

const focusAfterPress = vi.hoisted(() =>
  vi.fn((press: () => void) => {
    press();
  }),
);

vi.mock('src/chat/connection/conversation');
vi.mock('src/chat/inputFocus', () => ({
  useFocusAfterPress: () => focusAfterPress,
  useRegisterChatInputFocus: () => vi.fn(),
}));

describe('useCommandMenu, when its button opens it', () => {
  it('should say on its button that it is open when the visitor presses it', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { expanded: false, name: 'Menu' }));

    expect(screen.getByRole('button', { expanded: true, name: 'Close the menu' })).toBeDefined();
  });

  it('should take the focus when its button opens it', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    expect(document.activeElement).toBe(screen.getByRole('menu'));
  });

  it('should start on the last command when its button opens it', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    expect(screen.getByRole('menu').getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('menuitem', { name: 'Write to Eden' }).id,
    );
  });

  it('should go to the command above when the visitor presses the up arrow', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });

    expect(screen.getByRole('menu').getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('menuitemradio', { name: 'Moving' }).id,
    );
  });

  it.each(['Enter', ' '])('should stay open on the choice that the visitor makes when they press "%s"', (key) => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowRight' });

    fireEvent.keyDown(screen.getByRole('menu'), { key });

    expect(screen.getByRole('menuitemradio', { checked: true, name: 'Still' })).toBeDefined();
  });

  it('should run nothing when the Enter key that opened it is still down', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Enter', repeat: true });

    expect(screen.queryByRole('menu')).not.toBeNull();
  });

  it('should run nothing when the command is disabled', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'lost');
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('menuitem', { name: /Start over/ }));

    expect(restartConversation).not.toHaveBeenCalled();
  });

  it('should close, with the focus on its button, when a command runs', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('menuitem', { name: 'Start over' }));

    expect(document.activeElement).toBe(screen.getByRole('button', { expanded: false, name: 'Menu' }));
  });

  it('should give the focus its next place when a command runs', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('menuitem', { name: 'Start over' }));

    expect(focusAfterPress).toHaveBeenCalledOnce();
  });

  it('should close, with the focus on its button, when the visitor presses this button again', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('button', { name: 'Close the menu' }));

    expect(document.activeElement).toBe(screen.getByRole('button', { expanded: false, name: 'Menu' }));
  });

  it('should let Tab leave from its button when it is open', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    const isLeftToBrowser = fireEvent.keyDown(screen.getByRole('menu'), { key: 'Tab' });

    expect(isLeftToBrowser).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole('button', { expanded: false, name: 'Menu' }));
  });

  it('should close, with the focus in the field, when the visitor presses Escape', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('textbox'));
  });

  it('should close when the visitor presses outside the bar', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.pointerDown(document.body);

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('should stay open when the visitor presses in it', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.pointerDown(screen.getByRole('menu'));

    expect(screen.queryByRole('menu')).not.toBeNull();
  });

  it('should close when the field takes the focus', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    act(() => {
      screen.getByRole('textbox').focus();
    });

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('should start on the last command again when the visitor opens it another time', () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' });
    fireEvent.click(screen.getByRole('button', { name: 'Close the menu' }));

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    expect(screen.getByRole('menu').getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('menuitem', { name: 'Write to Eden' }).id,
    );
  });
});
