import { describe, expect, it } from 'vitest';

import { fakeSocket } from '../../test/helpers/fakeSocket.ts';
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

  it('sends a visitor message', () => {
    const message = { content: { payload: 'skills', text: 'Skills' }, language: 'en', type: 'DEFAULT' as const };

    emitSendUserMessage(message);

    expect(fakeSocket.emittedPayloads('send_userMessage')).toStrictEqual([message]);
  });
});
