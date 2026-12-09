/** The send_init event of src/chat/index.ts, with the server, the models and the middleware system mocked. */
import type { Server as HttpServer } from 'node:http';
import type { MockInstance } from 'vitest';

import { RateLimiterRes } from 'rate-limiter-flexible';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FakeClientSocket, Handler } from '../../test/helpers/fakeSocketServer.ts';

import { chains, clientSocket, FAKE_IDS } from '../../test/helpers/fakeSocketServer.ts';
import allRateLimiters from '../infra/rateLimiters/index.ts';
import Conversation from '../models/conversation/index.ts';
import User from '../models/user/index.ts';
import { logError } from '../utils/logger/index.ts';
import createSocket from './index.ts';

vi.mock('socket.io', async () => ({ Server: (await import('../../test/helpers/fakeSocketServer.ts')).FakeServer }));
vi.mock(import('./middlewareSystem/index.ts'), async () => ({
  default: (await import('../../test/helpers/fakeSocketServer.ts')).FakeMiddlewareSystem as never,
}));

const OTHER_CONVERSATION_ID = '0000000000000000000000c2';

/** Creates the server and connects a visitor, as Socket.IO would. */
async function connectedSocket(): Promise<FakeClientSocket> {
  const socket = clientSocket();
  const io = createSocket({} as unknown as HttpServer) as unknown as { handlers: Record<string, Handler> };
  await io.handlers['connection']?.(socket);
  return socket;
}

let findConversation: MockInstance;
beforeEach(() => {
  chains.length = 0;
  vi.spyOn(allRateLimiters.socketConnectionPerIp, 'consume').mockResolvedValue(new RateLimiterRes());
  vi.spyOn(User, 'exists').mockResolvedValue({ _id: FAKE_IDS.userId } as never);
  findConversation = vi
    .spyOn(Conversation, 'findByIdWithPopulate')
    .mockResolvedValue({ _id: FAKE_IDS.conversationId } as never);
});

describe('send_init', () => {
  it('on send_init, moves both chains to the conversation sent and runs the init chain', async () => {
    const socket = await connectedSocket();
    const otherConversation = { _id: OTHER_CONVERSATION_ID };
    findConversation.mockResolvedValueOnce(otherConversation);

    await socket.handlers['send_init']?.({ conversationId: OTHER_CONVERSATION_ID });

    const [init, reply] = chains;
    expect(findConversation).toHaveBeenLastCalledWith(OTHER_CONVERSATION_ID);
    expect(init?.setConversation).toHaveBeenCalledWith(otherConversation);
    expect(reply?.setConversation).toHaveBeenCalledWith(otherConversation);
    expect(init?.execute).toHaveBeenCalledWith({ conversationId: OTHER_CONVERSATION_ID });
    expect(reply?.execute).not.toHaveBeenCalled();
  });

  it('on send_init of an unknown conversation, disconnects', async () => {
    const socket = await connectedSocket();
    findConversation.mockResolvedValueOnce(null);

    await socket.handlers['send_init']?.({ conversationId: '0000000000000000000000ff' });

    expect(socket.disconnect).toHaveBeenCalledOnce();
    expect(chains[0]?.execute).not.toHaveBeenCalled();
  });

  it.each([{ conversationId: { $ne: null } }, { conversationId: 'abc' }, null])(
    'on send_init with an invalid conversation id, disconnects without a query: %o',
    async (payload) => {
      const socket = await connectedSocket();
      findConversation.mockClear();

      await socket.handlers['send_init']?.(payload);

      expect(findConversation).not.toHaveBeenCalled();
      expect(socket.disconnect).toHaveBeenCalledOnce();
      expect(chains[0]?.execute).not.toHaveBeenCalled();
    },
  );

  it('on send_init, logs a failure of the database and disconnects instead of rejecting', async () => {
    const socket = await connectedSocket();
    const error = new Error('Mongo down');
    findConversation.mockRejectedValueOnce(error);

    await expect(socket.handlers['send_init']?.({ conversationId: OTHER_CONVERSATION_ID })).resolves.toBeUndefined();

    expect(logError).toHaveBeenCalledWith(
      { conversationId: OTHER_CONVERSATION_ID, userId: FAKE_IDS.userId },
      'ERROR - socket send_init',
      error,
    );
    expect(socket.disconnect).toHaveBeenCalledOnce();
  });
});
