import type { ReactNode } from 'react';

import { act, renderHook } from '@testing-library/react';
import { RecoilRoot, useRecoilValue } from 'recoil';
import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../test/helpers/fakeSocket.ts';
import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from '../constants/index.js';
import SocketContext, { contextDefaultValue } from '../controllers/Socket/socketContext.js';
import { isChatLoaderVisibleState } from '../store/chat.js';
import { messagesState } from '../store/messages.js';
import { useSocket } from './useSocket.js';

function renderUseSocket(isConnected: boolean) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RecoilRoot>
      <SocketContext.Provider value={{ ...contextDefaultValue, isConnected }}>{children}</SocketContext.Provider>
    </RecoilRoot>
  );
  return renderHook(
    () => ({
      loader: useRecoilValue(isChatLoaderVisibleState),
      messages: useRecoilValue(messagesState),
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
});
