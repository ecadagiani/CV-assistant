import type { ReactNode } from 'react';

import { act, renderHook } from '@testing-library/react';
import { createStore, Provider, useAtomValue } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../../test/helpers/fakeSocket.ts';
import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../../constants/index.ts';
import { incognitoState, isAnswerPendingState, isChatLoaderVisibleState } from '../../store/chat.ts';
import { messagesState } from '../../store/messages.ts';
import resetSocket from './resetSocket.ts';
import { SocketContext } from './socketContext.ts';
import startSocket from './startSocket.ts';
import { useSocket } from './useSocket.ts';

vi.mock('./resetSocket.ts', () => ({ default: vi.fn() }));
vi.mock('./startSocket.ts', () => ({ default: vi.fn() }));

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
    store.set(isAnswerPendingState, false);
    const { result } = renderUseSocket(true, store);

    act(() => {
      result.current.socket.sendDefaultMessage({ payload: '', text: 'Hello' });
      result.current.socket.sendContactMessage({ body: 'Hello', email: 'visitor@example.test', name: 'Visitor' });
      result.current.socket.sendCancelContactMessage();
    });

    expect(fakeSocket.emittedPayloads('send_userMessage')).toHaveLength(emittedCount);
    expect(result.current.messages).toHaveLength(emittedCount);
    expect(store.get(isAnswerPendingState)).toBe(!isIncognito);
  });

  it('resets the conversation of its store', () => {
    const store = createStore();
    const { result } = renderUseSocket(true, store);

    result.current.socket.reset();

    expect(resetSocket).toHaveBeenCalledWith(store);
  });

  it.each([
    ['connects the socket, when the page has none', false],
    ['keeps the socket of the previous conversation, when a restart failed', true],
  ])('starts again after a failure, and %s', async (_case, isConnected) => {
    if (isConnected) fakeSocket.connect();
    vi.mocked(startSocket).mockResolvedValue({ conversationId: 'conversation-2', responses: [], userId: 'user-1' });
    const { result } = renderUseSocket(isConnected);

    result.current.socket.retryStart();
    await vi.waitFor(() => {
      expect(fakeSocket.connected).toBe(true);
    });
    await fakeSocket.receive('ready');

    await vi.waitFor(() => {
      expect(fakeSocket.emittedPayloads('send_init')).toStrictEqual([
        { conversationId: 'conversation-2', incognitoMode: false, language: 'en', userId: 'user-1' },
      ]);
    });
  });

  it('refuses to run outside SocketProvider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the error it rethrows
    expect(() => renderHook(() => useSocket(), { wrapper: Provider })).toThrow(
      'useSocketContext must be used within SocketProvider',
    );
  });
});
