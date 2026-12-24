import type { ReactNode } from 'react';

import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { sendMessage } from 'src/chat/connection/sendMessage';
import { ChatInputFocusContext } from 'src/chat/inputFocus';
import { INPUT_TYPE } from 'src/constants';
import { answerState } from 'src/store/answer';
import { connectionPhaseState } from 'src/store/connection';
import { contactInputValueState, currentInputState, questionValueState } from 'src/store/input';
import { waitingMessageState } from 'src/store/messages';
import { isReadOnlyState } from 'src/store/urlFlags';

import { fakeSocket } from '../../../test/helpers/fakeSocket';
import { useIntentLink } from './useIntentLink';

function renderIntentLink({ isIncognito = false } = {}) {
  const store = createStore();
  store.set(isReadOnlyState, isIncognito);
  store.set(connectionPhaseState, 'open');
  store.set(currentInputState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
  const focusChatInput = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <ChatInputFocusContext value={{ focusChatInput, registerFocusCallback: vi.fn() }}>
        {children}
      </ChatInputFocusContext>
    </Provider>
  );
  const { result } = renderHook(() => useIntentLink(), { wrapper });
  return { focusChatInput, result, store };
}

describe('useIntentLink', () => {
  it('sends the input of an auto-send link, back on the default form', () => {
    const { result, store } = renderIntentLink();

    act(() => {
      result.current?.({ autoSend: true, input: 'Show skills', payload: 'skills' });
    });

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: { payload: 'skills', text: 'Show skills' }, language: 'en', type: 'DEFAULT' },
    ]);
    expect(store.get(currentInputState).type).toBe(INPUT_TYPE.DEFAULT);
    expect(store.get(questionValueState)).toStrictEqual({ payload: '', value: '' });
  });

  it('puts the input of an auto-send link in the chat input while the chat waits, and keeps the question', () => {
    const { focusChatInput, result, store } = renderIntentLink();
    act(() => {
      store.set(connectionPhaseState, 'lost');
      sendMessage(store, { content: { text: 'What does Alex do?' }, language: 'en', type: 'DEFAULT' });
    });

    act(() => {
      result.current?.({ autoSend: true, input: 'Show skills', payload: 'skills' });
    });

    expect(store.get(waitingMessageState)?.content.content).toStrictEqual({ text: 'What does Alex do?' });
    expect(store.get(questionValueState)).toStrictEqual({ payload: 'skills', value: 'Show skills' });
    expect(focusChatInput).toHaveBeenCalledOnce();
  });

  it('puts the input of a link that does not auto-send in the chat input, and focuses it', () => {
    const { focusChatInput, result, store } = renderIntentLink();

    act(() => {
      result.current?.({ autoSend: false, input: 'Show skills', payload: 'skills' });
    });

    expect(fakeSocket.emitted).toStrictEqual([]);
    expect(store.get(questionValueState)).toStrictEqual({ payload: 'skills', value: 'Show skills' });
    expect(focusChatInput).toHaveBeenCalledOnce();
  });

  it('keeps what the visitor typed in the contact form, even after they sent it', () => {
    const { result, store } = renderIntentLink();
    const typed = { body: 'Hello', email: 'sam@example.test', name: 'Sam' };
    act(() => {
      store.set(contactInputValueState, typed);
      sendMessage(store, { content: typed, language: 'en', type: 'CONTACT_SIMPLE_SEND' });
      store.set(answerState, 'missing');
    });

    act(() => {
      result.current?.({ autoSend: true, input: 'Show skills', payload: 'skills' });
    });

    expect(store.get(currentInputState).type).toBe(INPUT_TYPE.DEFAULT);
    expect(store.get(contactInputValueState)).toStrictEqual(typed);
  });

  it('gives no handler in incognito mode, so the links render as plain text that nothing can click', () => {
    const { result } = renderIntentLink({ isIncognito: true });

    expect(result.current).toBeNull();
  });
});
