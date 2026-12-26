import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { restartConversation } from 'src/chat/connection/conversation';
import { useReducedMotion } from 'src/hooks/useReducedMotion';
import i18n from 'src/i18n';
import { emitSendUserMessage } from 'src/services/socket';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { isFaceFrozenState, themePreferenceState } from 'src/store/settings';
import { isReadOnlyState } from 'src/store/urlFlags';

import MessageForm from '../MessageForm';

vi.mock('src/chat/connection/conversation');
vi.mock('src/chat/inputFocus', () => ({
  useFocusAfterPress: () => (press: () => void) => {
    press();
  },
  useRegisterChatInputFocus: () => vi.fn(),
}));
vi.mock('src/hooks/useReducedMotion');
vi.mock('src/services/socket');

describe('useCommands', () => {
  it('should open another conversation when the visitor starts over', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('menuitem', { name: 'Start over' }));

    expect(restartConversation).toHaveBeenCalledExactlyOnceWith(store);
  });

  it('should ask the server for the contact form when the visitor wants to write', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('menuitem', { name: 'Write to Eden' }));

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith({
      content: { payload: 'contact_simple', text: 'Write to Eden' },
      language: 'en',
      type: 'DEFAULT',
    });
  });

  it('should change the language of the page when the visitor chooses another one', async () => {
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'FR' }));

    await waitFor(() => {
      expect(i18n.language).toBe('fr');
    });
  });

  it('should change the theme when the visitor chooses another one', () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Dark' }));

    expect(store.get(themePreferenceState)).toBe('dark');
  });

  it('should stop the face when the visitor wants it still', () => {
    const store = createStore();
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Still' }));

    expect(store.get(isFaceFrozenState)).toBe(true);
  });

  it.each([/Start over/, /Write to Eden/])('should say that %s is offline when the connection is lost', (name) => {
    const store = createStore();
    store.set(connectionPhaseState, 'lost');
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    expect(screen.getByRole('menuitem', { name }).textContent).toContain('offline');
  });

  it.each([/Start over/, /Write to Eden/])('should say that %s is read only when nothing can be sent', (name) => {
    const store = createStore();
    store.set(isReadOnlyState, true);
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    expect(screen.getByRole('menuitem', { name }).textContent).toContain('read only');
  });

  it('should offer the contact form after the answer when one is on its way', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    store.set(answerState, 'pending');
    render(
      <Provider store={store}>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    expect(screen.getByRole('menuitem', { name: /Write to Eden/ }).textContent).toContain('after the answer');
  });

  it('should say that the system stops the face when the visitor asks it for less motion', () => {
    vi.mocked(useReducedMotion).mockReturnValue(true);
    render(
      <Provider>
        <MessageForm />
      </Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));

    expect(screen.getByRole('menuitem', { name: /Face/ }).textContent).toContain('still, set by your system');
  });
});
