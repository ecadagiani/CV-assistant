import { renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import i18n from 'src/i18n';
import { emitSendUserMessage } from 'src/services/socket';
import { connectionPhaseState } from 'src/store/connection';

import { useConversationActions } from './useConversationActions';

vi.mock('src/services/socket');

describe('useConversationActions', () => {
  it('should send a question in the language of the page', async () => {
    await i18n.changeLanguage('fr');
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    const { result } = renderHook(useConversationActions, {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    result.current.sendDefaultMessage({ payload: 'skills', text: 'Skills' });

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith({
      content: { payload: 'skills', text: 'Skills' },
      language: 'fr',
      type: 'DEFAULT',
    });
  });

  it('should send the contact form', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    const { result } = renderHook(useConversationActions, {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    result.current.sendContactMessage({ body: 'Hello', email: 'sam@example.test', name: 'Sam' });

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith({
      content: { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
      language: 'en',
      type: 'CONTACT_SIMPLE_SEND',
    });
  });

  it('should tell the server that the visitor cancelled the contact form', () => {
    const store = createStore();
    store.set(connectionPhaseState, 'open');
    const { result } = renderHook(useConversationActions, {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    });

    result.current.sendCancelContactMessage();

    expect(emitSendUserMessage).toHaveBeenCalledExactlyOnceWith({
      content: {},
      language: 'en',
      type: 'CONTACT_SIMPLE_CANCEL',
    });
  });
});
