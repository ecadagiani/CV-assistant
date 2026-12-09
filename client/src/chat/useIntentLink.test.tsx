import type { ReactNode } from 'react';

import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../test/helpers/fakeSocket.ts';
import { INPUT_TYPE } from '../constants/index.ts';
import { incognitoState, isInputDisabledState } from '../store/chat.ts';
import { defaultInputValueState, inputTypeState } from '../store/input.ts';
import { ChatInputFocusContext } from './inputFocus.ts';
import { SocketContext } from './socket/socketContext.ts';
import useIntentLink from './useIntentLink.ts';

function renderIntentLink({ isIncognito = false } = {}) {
  const store = createStore();
  store.set(incognitoState, isIncognito);
  store.set(isInputDisabledState, false);
  store.set(inputTypeState, { data: {}, type: INPUT_TYPE.CONTACT_SIMPLE });
  const focusChatInput = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <SocketContext value={{ isConnected: true }}>
        <ChatInputFocusContext value={{ focusChatInput, formShake: false, registerFocusCallback: vi.fn() }}>
          {children}
        </ChatInputFocusContext>
      </SocketContext>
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
    expect(store.get(inputTypeState).type).toBe(INPUT_TYPE.DEFAULT);
    expect(store.get(defaultInputValueState)).toStrictEqual({ payload: '', value: '' });
  });

  it('puts the input of a link that does not auto-send in the chat input, and focuses it', () => {
    const { focusChatInput, result, store } = renderIntentLink();

    act(() => {
      result.current?.({ autoSend: false, input: 'Show skills', payload: 'skills' });
    });

    expect(fakeSocket.emitted).toStrictEqual([]);
    expect(store.get(defaultInputValueState)).toStrictEqual({ payload: 'skills', value: 'Show skills' });
    expect(focusChatInput).toHaveBeenCalledOnce();
  });

  it('gives no handler in incognito mode, so the links render as plain text and leave the form as it is', () => {
    const { result, store } = renderIntentLink({ isIncognito: true });

    expect(result.current).toBeNull();
    expect(store.get(inputTypeState).type).toBe(INPUT_TYPE.CONTACT_SIMPLE);
  });
});
