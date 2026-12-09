import type { ReactNode } from 'react';

import { act, renderHook } from '@testing-library/react';
import { createStore, Provider, useAtomValue } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { incognitoState, isChatLoaderVisibleState, isInputDisabledState } from '../../store/chat.ts';
import { messagesState } from '../../store/messages.ts';
import resetSocket from './resetSocket.ts';
import { SocketContext } from './socketContext.ts';
import { useSocket } from './useSocket.ts';

vi.mock('./resetSocket.ts', () => ({ default: vi.fn() }));

function renderUseSocket(isConnected: boolean, store = createStore()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>
      <SocketContext value={{ isConnected }}>{children}</SocketContext>
    </Provider>
  );
  return renderHook(
    () => ({
      loader: useAtomValue(isChatLoaderVisibleState),
      messages: useAtomValue(messagesState),
      socket: useSocket(),
    }),
    { wrapper },
  );
}

describe('useSocket', () => {
  it('sends a message, shows it as the visitor own message, and waits for the reply', () => {
    const { result } = renderUseSocket(true);

    act(() => {
      result.current.socket.sendDefaultMessage({ payload: 'skills', text: 'Skills' });
    });

    const content = { payload: 'skills', text: 'Skills' };
    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content, language: 'en', type: USER_MESSAGE_TYPE.DEFAULT },
    ]);
    expect(result.current.messages).toMatchObject([
      { content: { content, type: USER_MESSAGE_TYPE.DEFAULT }, isOwn: true, type: RESPONSE_TYPE.USER_MESSAGE },
    ]);
    expect(result.current.loader).toBe(true);
  });

  it('sends the contact form and its cancellation', () => {
    const { result } = renderUseSocket(true);
    const contact = { body: 'Hello', email: 'visitor@example.test', name: 'Visitor' };

    act(() => {
      result.current.socket.sendContactMessage(contact);
      result.current.socket.sendCancelContactMessage();
    });

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([
      { content: contact, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND },
      { content: {}, language: 'en', type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL },
    ]);
  });

  it('drops the message while the socket is disconnected', () => {
    const { result } = renderUseSocket(false);

    act(() => {
      result.current.socket.sendDefaultMessage({ payload: '', text: 'Hello?' });
    });

    expect(fakeSocket.emitted).toStrictEqual([]);
    expect(result.current.messages).toStrictEqual([]);
    expect(result.current.socket.isConnected).toBe(false);
  });

  it.each([
    [false, 3],
    [true, 0],
  ])('in incognito mode %s, emits %i of the messages of every send function', (isIncognito, emittedCount) => {
    const store = createStore();
    store.set(incognitoState, isIncognito);
    store.set(isInputDisabledState, false);
    const { result } = renderUseSocket(true, store);

    act(() => {
      result.current.socket.sendDefaultMessage({ payload: '', text: 'Hello' });
      result.current.socket.sendContactMessage({ body: 'Hello', email: 'visitor@example.test', name: 'Visitor' });
      result.current.socket.sendCancelContactMessage();
    });

    expect(fakeSocket.emittedPayloads('send_userMessage')).toHaveLength(emittedCount);
    expect(result.current.messages).toHaveLength(emittedCount);
    expect(store.get(isInputDisabledState)).toBe(!isIncognito);
  });

  it('reads the incognito flag at the time of the send', () => {
    const store = createStore();
    const { result } = renderUseSocket(true, store);
    const { sendDefaultMessage } = result.current.socket;

    store.set(incognitoState, true);
    act(() => {
      sendDefaultMessage({ payload: '', text: 'Hello' });
    });

    expect(fakeSocket.emitted).toStrictEqual([]);
  });

  it('resets the conversation of its store', () => {
    const store = createStore();
    const { result } = renderUseSocket(true, store);

    result.current.socket.reset();

    expect(resetSocket).toHaveBeenCalledWith(store);
  });

  it('refuses to run outside SocketProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the error it rethrows
    expect(() => renderHook(() => useSocket(), { wrapper: Provider })).toThrow(
      'useSocketContext must be used within SocketProvider',
    );
  });
});
