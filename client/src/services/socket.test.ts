import { describe, expect, it, vi } from 'vitest';

import { fakeSocket } from '../../test/helpers/fakeSocket.ts';
import { EVENT_CHAT_SEND_MESSAGE } from './event.ts';
import { connect, emitInitializeConversation, emitSendUserMessage } from './socket.ts';

describe('socket service', () => {
  it('connects with the ids in the handshake', () => {
    connect('user-1', 'conversation-1');

    expect(fakeSocket.auth).toStrictEqual({ conversationId: 'conversation-1', userId: 'user-1' });
    expect(fakeSocket.connected).toBe(true);
  });

  it('initializes a conversation, out of incognito mode by default', () => {
    emitInitializeConversation('user-1', 'conversation-1', 'fr');

    expect(fakeSocket.emitted).toStrictEqual([
      {
        event: 'send_init',
        payload: { conversationId: 'conversation-1', incognitoMode: false, language: 'fr', userId: 'user-1' },
      },
    ]);
  });

  it('sends a visitor message, and dispatches it to the window', () => {
    const listener = vi.fn();
    window.addEventListener(EVENT_CHAT_SEND_MESSAGE, listener);
    const message = { content: { payload: 'skills', text: 'Skills' }, language: 'en', type: 'DEFAULT' as const };

    emitSendUserMessage(message);

    window.removeEventListener(EVENT_CHAT_SEND_MESSAGE, listener);
    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([message]);
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toStrictEqual(message);
  });
});
