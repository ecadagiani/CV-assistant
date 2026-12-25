import { render, screen } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { ChatInputFocusContext } from 'src/chat/inputFocus';
import { ChatScrollContext } from 'src/chat/scroll/chatScrollContext';
import { currentInputState, showInputAction } from 'src/store/input';
import { isReadOnlyState } from 'src/store/urlFlags';
import { MEDIA } from 'src/styles/breakpoints';

import { matchQueries } from '../../../test/helpers/matchMedia';
import Composer from './Composer';

describe('Composer', () => {
  it('should show the question field when the server asks for no other form', () => {
    render(
      <Provider>
        <ChatScrollContext value={{ focusCurrentExchange: vi.fn(), showCurrentExchange: vi.fn() }}>
          <ChatInputFocusContext value={{ focusChatInput: vi.fn(), registerFocusCallback: vi.fn() }}>
            <Composer />
          </ChatInputFocusContext>
        </ChatScrollContext>
      </Provider>,
    );

    expect(screen.getByRole('textbox', { name: 'Your question' })).toBeDefined();
  });

  it('should show the contact form when the server asks for it', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });

    render(
      <Provider store={store}>
        <ChatScrollContext value={{ focusCurrentExchange: vi.fn(), showCurrentExchange: vi.fn() }}>
          <ChatInputFocusContext value={{ focusChatInput: vi.fn(), registerFocusCallback: vi.fn() }}>
            <Composer />
          </ChatInputFocusContext>
        </ChatScrollContext>
      </Provider>,
    );

    expect(screen.getByRole('form', { name: 'Write to Eden' })).toBeDefined();
  });

  it('should have nothing to write in when the conversation is read-only, even where a form was open', () => {
    const store = createStore();
    store.set(currentInputState, { data: {}, type: 'CONTACT_SIMPLE' });
    store.set(isReadOnlyState, true);

    render(
      <Provider store={store}>
        <ChatScrollContext value={{ focusCurrentExchange: vi.fn(), showCurrentExchange: vi.fn() }}>
          <ChatInputFocusContext value={{ focusChatInput: vi.fn(), registerFocusCallback: vi.fn() }}>
            <Composer />
          </ChatInputFocusContext>
        </ChatScrollContext>
      </Provider>,
    );

    expect(screen.queryAllByRole('textbox')).toStrictEqual([]);
  });

  it('should open on the address when the server had refused it before the page was loaded again', () => {
    matchQueries(MEDIA.fine);
    const store = createStore();
    store.set(showInputAction, {
      data: { body: 'Are you available in January?', email: 'sam@example.test', name: 'Sam Visitor' },
      refusedField: 'email',
      type: 'CONTACT_SIMPLE',
    });

    render(
      <Provider store={store}>
        <ChatScrollContext value={{ focusCurrentExchange: vi.fn(), showCurrentExchange: vi.fn() }}>
          <ChatInputFocusContext value={{ focusChatInput: vi.fn(), registerFocusCallback: vi.fn() }}>
            <Composer />
          </ChatInputFocusContext>
        </ChatScrollContext>
      </Provider>,
    );

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Email address' }));
  });
});
