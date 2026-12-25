/** The two events of a connected page are covered by test/integration/chat*.test.ts, over a real socket. */
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fakeConversation, fakeSocket, fakeVisitorSocket } from '../../test/helpers/chatFakes.ts';
import { rateLimiters } from '../infra/rateLimiters.ts';
import { ConversationModel } from '../models/conversation.ts';
import { UserModel } from '../models/user.ts';
import { greetVisitor } from './greet.ts';
import { attachChat, connectVisitor, enterConversation } from './index.ts';

vi.mock('socket.io', () => ({
  Server: vi.fn(
    class {
      on = vi.fn();
    },
  ),
}));
vi.mock('../config.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  FRONT_URL: 'https://front.test',
}));
vi.mock('./greet.ts', () => ({ greetVisitor: vi.fn() }));
vi.mock('./reply.ts', () => ({ replyToVisitor: vi.fn() }));

beforeEach(() => {
  vi.spyOn(rateLimiters.connectionPerIp, 'request').mockResolvedValue({ isAllowed: true });
  vi.spyOn(UserModel, 'exists').mockResolvedValue({ _id: '0000000000000000000000a1' } as never);
  vi.spyOn(ConversationModel, 'findByIdWithPopulate').mockResolvedValue(fakeConversation());
});

describe('attachChat', () => {
  it('should let only the pages of the site connect', () => {
    const httpServer = createServer();

    attachChat(httpServer);

    expect(Server).toHaveBeenCalledExactlyOnceWith(httpServer, {
      cors: { methods: ['GET', 'POST'], origin: 'https://front.test' },
    });
  });
});

describe('connectVisitor', () => {
  it('should tell the page that it can start when it sends known ids', async () => {
    const { disconnect, emit, socket } = fakeVisitorSocket({
      conversationId: '0000000000000000000000c1',
      userId: '0000000000000000000000a1',
    });

    await connectVisitor(socket);

    expect(emit).toHaveBeenCalledExactlyOnceWith('ready', {
      conversationId: '0000000000000000000000c1',
      userId: '0000000000000000000000a1',
    });
    expect(disconnect).not.toHaveBeenCalled();
  });

  it('should tell the page when to try again when its IP connects too often', async () => {
    vi.spyOn(rateLimiters.connectionPerIp, 'request').mockResolvedValue({
      isAllowed: false,
      isFirstRefusal: true,
      retryAfterMs: 750,
    });
    const { disconnect, emit, socket } = fakeVisitorSocket();

    await connectVisitor(socket);

    expect(emit).toHaveBeenCalledExactlyOnceWith('blocked', { 'retry-ms': 750 });
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it.each([
    ['no conversation id', { userId: '0000000000000000000000a1' }],
    ['no user id', { conversationId: '0000000000000000000000c1' }],
    ['an object as user id', { conversationId: '0000000000000000000000c1', userId: { $ne: null } }],
  ])('should disconnect the page, without reading the database, when it sends %s', async (_case, auth) => {
    const findUser = vi.spyOn(UserModel, 'exists');
    const { disconnect, socket } = fakeVisitorSocket(auth);

    await connectVisitor(socket);

    expect(disconnect).toHaveBeenCalledOnce();
    expect(findUser).not.toHaveBeenCalled();
  });

  it('should disconnect the page when its user is unknown', async () => {
    vi.spyOn(UserModel, 'exists').mockResolvedValue(null);
    const { disconnect, socket } = fakeVisitorSocket();

    await connectVisitor(socket);

    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('should disconnect the page when its conversation is unknown', async () => {
    vi.spyOn(ConversationModel, 'findByIdWithPopulate').mockResolvedValue(null);
    const { disconnect, socket } = fakeVisitorSocket();

    await connectVisitor(socket);

    expect(disconnect).toHaveBeenCalledOnce();
  });

  it('should disconnect the page, without rejecting, when the database fails', async () => {
    vi.spyOn(UserModel, 'exists').mockRejectedValue(new Error('Mongo down'));
    const { disconnect, socket } = fakeVisitorSocket();

    await connectVisitor(socket);

    expect(disconnect).toHaveBeenCalledOnce();
  });
});

describe('enterConversation', () => {
  it('should greet the visitor in the conversation of their page', async () => {
    const newConversation = fakeConversation();
    vi.spyOn(ConversationModel, 'findByIdWithPopulate').mockResolvedValue(newConversation);
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    await enterConversation(fakeVisitorSocket().socket, visitor, {
      conversationId: '0000000000000000000000c2',
      language: 'fr',
    });

    expect(ConversationModel.findByIdWithPopulate).toHaveBeenCalledExactlyOnceWith('0000000000000000000000c2');
    expect(visitor.conversation).toBe(newConversation);
    expect(greetVisitor).toHaveBeenCalledExactlyOnceWith(visitor, 'fr');
  });

  it.each(['de', { $ne: 'en' }])('should ignore the language %j, which the site does not speak', async (language) => {
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    await enterConversation(fakeVisitorSocket().socket, visitor, {
      conversationId: '0000000000000000000000c1',
      language,
    });

    expect(greetVisitor).toHaveBeenCalledExactlyOnceWith(visitor, undefined);
  });

  it('should only change the conversation when the visitor is incognito', async () => {
    const newConversation = fakeConversation();
    vi.spyOn(ConversationModel, 'findByIdWithPopulate').mockResolvedValue(newConversation);
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    await enterConversation(fakeVisitorSocket().socket, visitor, {
      conversationId: '0000000000000000000000c2',
      incognitoMode: true,
    });

    expect(visitor.conversation).toBe(newConversation);
    expect(greetVisitor).not.toHaveBeenCalled();
  });

  it.each([
    ['no payload', null],
    ['a malformed id', { conversationId: 'abc' }],
    ['an object as id', { conversationId: { $ne: null } }],
  ])('should disconnect the page, without reading the database, when it sends %s', async (_case, payload) => {
    const { disconnect, socket } = fakeVisitorSocket();

    await enterConversation(socket, { conversation: fakeConversation(), socket: fakeSocket() }, payload);

    expect(disconnect).toHaveBeenCalledOnce();
    expect(ConversationModel.findByIdWithPopulate).not.toHaveBeenCalled();
  });

  it('should disconnect the page when the conversation is unknown', async () => {
    vi.spyOn(ConversationModel, 'findByIdWithPopulate').mockResolvedValue(null);
    const { disconnect, socket } = fakeVisitorSocket();
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    await enterConversation(socket, visitor, { conversationId: '0000000000000000000000c2' });

    expect(disconnect).toHaveBeenCalledOnce();
    expect(greetVisitor).not.toHaveBeenCalled();
  });

  it('should disconnect the page, without rejecting, when the database fails', async () => {
    vi.spyOn(ConversationModel, 'findByIdWithPopulate').mockRejectedValue(new Error('Mongo down'));
    const { disconnect, socket } = fakeVisitorSocket();
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    await enterConversation(socket, visitor, { conversationId: '0000000000000000000000c2' });

    expect(disconnect).toHaveBeenCalledOnce();
  });
});
