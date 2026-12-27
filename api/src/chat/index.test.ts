/** The two events of a connected page are covered by test/integration/chat*.test.ts, over a real socket. */
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CONVERSATION_ID,
  fakeConversation,
  fakeSocket,
  fakeVisitorSocket,
  USER_ID,
} from '../../test/helpers/chatFakes.ts';
import { findConversation } from '../controllers/conversationController.ts';
import { rateLimiters } from '../infra/rateLimiters.ts';
import { greetVisitor } from './greet.ts';
import { attachChat, connectVisitor, openPage } from './index.ts';
import { loadConversation } from './storedConversation.ts';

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
vi.mock('../controllers/conversationController.ts', () => ({ findConversation: vi.fn() }));
vi.mock('./greet.ts', () => ({ greetVisitor: vi.fn() }));
vi.mock('./reply.ts', () => ({ replyToVisitor: vi.fn() }));
vi.mock('./storedConversation.ts', () => ({ loadConversation: vi.fn() }));

beforeEach(() => {
  vi.spyOn(rateLimiters.connectionPerIp, 'request').mockResolvedValue({ isAllowed: true });
  vi.mocked(findConversation).mockResolvedValue({
    conversation: { _id: CONVERSATION_ID, messages: [] },
    user: { _id: USER_ID, conversations: [], secret: 'secret-1' },
  });
  vi.mocked(loadConversation).mockResolvedValue(fakeConversation());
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
  it('should tell the page that it can start when the conversation is one of its visitor', async () => {
    const { disconnect, emit, socket } = fakeVisitorSocket({
      conversationId: '0000000000000000000000c1',
      userSecret: 'secret-1',
    });

    await connectVisitor(socket);

    expect(findConversation).toHaveBeenCalledExactlyOnceWith({
      conversationId: '0000000000000000000000c1',
      userSecret: 'secret-1',
    });
    expect(emit).toHaveBeenCalledExactlyOnceWith('ready');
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
    ['no conversation id', { userSecret: 'secret-1' }],
    ['a malformed conversation id', { conversationId: 'abc', userSecret: 'secret-1' }],
    ['no secret', { conversationId: '0000000000000000000000c1' }],
    ['an object as secret', { conversationId: '0000000000000000000000c1', userSecret: { $ne: null } }],
  ])('should disconnect the page, without reading the database, when it sends %s', async (_case, auth) => {
    const { disconnect, socket } = fakeVisitorSocket(auth);

    await connectVisitor(socket);

    expect(disconnect).toHaveBeenCalledOnce();
    expect(findConversation).not.toHaveBeenCalled();
  });

  it('should disconnect the page, without loading the conversation, when it is not one of its visitor', async () => {
    vi.mocked(findConversation).mockResolvedValue({
      conversation: undefined,
      user: { _id: USER_ID, conversations: [], secret: 'secret-1' },
    });
    const { disconnect, emit, socket } = fakeVisitorSocket();

    await connectVisitor(socket);

    expect(disconnect).toHaveBeenCalledOnce();
    expect(emit).not.toHaveBeenCalled();
    expect(loadConversation).not.toHaveBeenCalled();
  });

  it('should disconnect the page, without rejecting, when the database fails', async () => {
    vi.mocked(findConversation).mockRejectedValue(new Error('Mongo down'));
    const { disconnect, socket } = fakeVisitorSocket();

    await connectVisitor(socket);

    expect(disconnect).toHaveBeenCalledOnce();
  });
});

describe('openPage', () => {
  it('should greet the visitor in the language of their page', async () => {
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    await openPage(fakeVisitorSocket().socket, visitor, { language: 'fr' });

    expect(greetVisitor).toHaveBeenCalledExactlyOnceWith(visitor, 'fr');
  });

  it.each(['de', { $ne: 'en' }])('should ignore the language %j, which the site does not speak', async (language) => {
    const visitor = { conversation: fakeConversation(), socket: fakeSocket() };

    await openPage(fakeVisitorSocket().socket, visitor, { language });

    expect(greetVisitor).toHaveBeenCalledExactlyOnceWith(visitor, undefined);
  });

  it('should disconnect the page when it sends no payload', async () => {
    const { disconnect, socket } = fakeVisitorSocket();

    await openPage(socket, { conversation: fakeConversation(), socket: fakeSocket() }, null);

    expect(disconnect).toHaveBeenCalledOnce();
    expect(greetVisitor).not.toHaveBeenCalled();
  });
});
