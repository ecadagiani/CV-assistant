/**
 * The Socket.IO connection (src/socket/index.js), with the server, the models and the middleware system
 * mocked: the guards before a visitor is connected, the two middleware chains and their events.
 * The chains run for real in test/integration/chat.test.ts.
 */
import { RateLimiterRes } from 'rate-limiter-flexible';
import { beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

import changeLanguageMiddleware from '../chatMiddlewares/changeLanguage/index.js';
import checkBanIpSocketMiddleware from '../chatMiddlewares/checkBanIp/index.js';
import checkUserMessageMiddleware from '../chatMiddlewares/checkUserMessage/index.js';
import createInitMessageMiddleware from '../chatMiddlewares/createInitMessage/index.js';
import createMessageMiddleware from '../chatMiddlewares/createMessage/index.js';
import errorChatMiddleware from '../chatMiddlewares/errorChat/index.js';
import execActionsMiddleware from '../chatMiddlewares/execActions/index.js';
import findButtonsMiddleware from '../chatMiddlewares/findButtons/index.js';
import findInputMiddleware from '../chatMiddlewares/findInput/index.js';
import findIntentMiddleware from '../chatMiddlewares/findIntent/index.js';
import findTextResponsesMiddleware from '../chatMiddlewares/findTextResponses/index.js';
import llmResponseMiddleware from '../chatMiddlewares/llmResponse/index.js';
import populateConversationMiddleware from '../chatMiddlewares/populateConversation/index.js';
import {
  rateLimiteOneReplyAtTimeMiddleware,
  rateLimitSocketMiddleware,
} from '../chatMiddlewares/rateLimiters/index.js';
import sendResponseMiddleware from '../chatMiddlewares/sendResponse/index.js';
import setInitBooleanMiddleware from '../chatMiddlewares/setInitBoolean/index.js';
import setQuestionIdMiddleware from '../chatMiddlewares/setQuestionId/index.js';
import setResponseIdMiddleware from '../chatMiddlewares/setResponseId/index.js';
import validateUserMessageMiddleware from '../chatMiddlewares/validateUserMessage/index.js';
import waitingMessageMiddleware from '../chatMiddlewares/waitingMessage/index.js';
import Conversation from '../models/conversation/index.js';
import User from '../models/user/index.js';
import allRateLimiters from '../rateLimiters/index.js';
import { logError } from '../utils/logger/index.js';
import createSocket from './index.js';

type Handler = (...args: unknown[]) => Promise<void>;

interface FakeChain {
  conversation: unknown;
  errorMiddlewares: unknown[];
  execute: ReturnType<typeof vi.fn>;
  middlewares: unknown[];
  setConversation: ReturnType<typeof vi.fn>;
}

const { chains, Server } = vi.hoisted(() => {
  const createdChains: FakeChain[] = [];
  return {
    chains: createdChains,
    Server: vi.fn(
      class {
        handlers: Record<string, Handler> = {};
        on(event: string, handler: Handler) {
          this.handlers[event] = handler;
        }
      },
    ),
  };
});

vi.mock('socket.io', () => ({ Server }));
// imports src/react-email/dist, built by `npm run email:build` and absent from a fresh clone
vi.mock('../controllers/emailController/index.js', () => ({ sendContactSimpleMail: vi.fn() }));
// a chain records its middlewares instead of running them
vi.mock(import('../utils/chatMiddlewareSystem/index.js'), () => ({
  default: vi.fn(
    class {
      conversation: unknown;
      errorMiddlewares: unknown[] = [];
      execute = vi.fn();
      middlewares: unknown[] = [];
      setConversation = vi.fn((conversation: unknown) => {
        this.conversation = conversation;
      });
      constructor(_socket: unknown, conversation: unknown) {
        this.conversation = conversation;
        chains.push(this);
      }
      onError(middleware: unknown) {
        this.errorMiddlewares.push(middleware);
      }
      use(middleware: unknown) {
        this.middlewares.push(middleware);
      }
    } as never,
  ),
}));

// created in an async init(): typed as possibly undefined, though set at import
const connectionLimiter = allRateLimiters.socketConnectionPerIp;
if (!connectionLimiter) throw new Error('The socketConnectionPerIp rate limiter does not exist');

interface FakeClientSocket {
  disconnect: ReturnType<typeof vi.fn>;
  emit: ReturnType<typeof vi.fn>;
  handlers: Record<string, Handler>;
  handshake: { address: string; auth: Record<string, string | undefined> };
  on: (event: string, handler: Handler) => void;
  sendResponses?: (responses: unknown) => Promise<void>;
  sendStream?: (messageId: string, content: string, isDone: boolean) => Promise<void>;
}

function clientSocket(auth: Record<string, string | undefined> = { conversationId: 'c1', userId: 'u1' }) {
  const socket: FakeClientSocket = {
    disconnect: vi.fn(),
    emit: vi.fn(),
    handlers: {},
    handshake: { address: '10.2.0.1', auth },
    on(event, handler) {
      socket.handlers[event] = handler;
    },
  };
  return socket;
}

const conversation = { _id: 'c1' };

/** Creates the server and connects the socket, as Socket.IO would. */
async function connect(socket: FakeClientSocket): Promise<void> {
  const io = createSocket({}) as unknown as { handlers: Record<string, Handler> };
  await io.handlers['connection']?.(socket);
}

// a static added to the model in src/models/conversation/index.js, untyped
const ConversationModel = Conversation as unknown as { findByIdWithPopulate: (id: string) => Promise<unknown> };

let consume: MockInstance;
let findConversation: MockInstance;
let userExists: MockInstance;
beforeEach(() => {
  chains.length = 0;
  consume = vi.spyOn(connectionLimiter, 'consume').mockResolvedValue(new RateLimiterRes());
  userExists = vi.spyOn(User, 'exists').mockResolvedValue({ _id: 'u1' } as never);
  findConversation = vi.spyOn(ConversationModel, 'findByIdWithPopulate').mockResolvedValue(conversation);
});

describe('createSocket', () => {
  it('accepts the methods and the origin of the front', () => {
    createSocket({ server: true });

    expect(Server).toHaveBeenCalledWith(
      { server: true },
      { cors: { methods: ['GET', 'POST'], origin: 'http://localhost:3000' } },
    );
  });

  it('logs an error thrown while connecting instead of crashing', async () => {
    const error = new Error('Mongo down');
    userExists.mockRejectedValueOnce(error);

    await connect(clientSocket());

    expect(logError).toHaveBeenCalledWith({}, 'ERROR - socket onConnection', error);
  });
});

describe('connection guards', () => {
  it('tells a visitor over 10 connections per second when to retry, and disconnects them', async () => {
    const limited = new RateLimiterRes(0, 750);
    consume.mockRejectedValueOnce(limited);
    const socket = clientSocket();

    await connect(socket);

    expect(socket.emit).toHaveBeenCalledExactlyOnceWith('blocked', { 'retry-ms': 750 });
    expect(socket.disconnect).toHaveBeenCalledOnce();
    expect(userExists).not.toHaveBeenCalled();
  });

  it('disconnects without telling when the rate limiter fails', async () => {
    consume.mockRejectedValueOnce(new Error('limiter failure'));
    const socket = clientSocket();

    await connect(socket);

    expect(socket.emit).not.toHaveBeenCalled();
    expect(socket.disconnect).toHaveBeenCalledOnce();
    expect(logError).toHaveBeenCalled();
  });

  it.each([{ conversationId: 'c1' }, { userId: 'u1' }])('disconnects a socket without both ids: %o', async (auth) => {
    const socket = clientSocket(auth);

    await connect(socket);

    expect(socket.disconnect).toHaveBeenCalledOnce();
    expect(userExists).not.toHaveBeenCalled();
  });

  it('disconnects an unknown user', async () => {
    userExists.mockResolvedValueOnce(null);
    const socket = clientSocket();

    await connect(socket);

    expect(socket.disconnect).toHaveBeenCalledOnce();
    expect(chains).toHaveLength(0);
  });

  it('disconnects an unknown conversation', async () => {
    findConversation.mockResolvedValueOnce(null);
    const socket = clientSocket();

    await connect(socket);

    expect(socket.disconnect).toHaveBeenCalledOnce();
    expect(chains).toHaveLength(0);
  });
});

describe('connected visitor', () => {
  it('builds the init and the reply chains in order, each with errorChat', async () => {
    await connect(clientSocket());

    const [init, reply] = chains;
    expect(init?.conversation).toBe(conversation);
    expect(init?.errorMiddlewares).toStrictEqual([errorChatMiddleware]);
    expect(init?.middlewares).toStrictEqual([
      createInitMessageMiddleware,
      setInitBooleanMiddleware,
      setQuestionIdMiddleware,
      setResponseIdMiddleware,
      findTextResponsesMiddleware,
      findButtonsMiddleware,
      findInputMiddleware,
      sendResponseMiddleware,
    ]);
    expect(reply?.errorMiddlewares).toStrictEqual([errorChatMiddleware]);
    expect(reply?.middlewares).toStrictEqual([
      rateLimitSocketMiddleware,
      checkBanIpSocketMiddleware,
      rateLimiteOneReplyAtTimeMiddleware,
      validateUserMessageMiddleware,
      createMessageMiddleware,
      waitingMessageMiddleware,
      populateConversationMiddleware,
      checkUserMessageMiddleware,
      findIntentMiddleware,
      setQuestionIdMiddleware,
      changeLanguageMiddleware,
      execActionsMiddleware,
      setResponseIdMiddleware,
      findTextResponsesMiddleware,
      llmResponseMiddleware,
      findButtonsMiddleware,
      findInputMiddleware,
      sendResponseMiddleware,
    ]);
  });

  it('emits ready, and sends responses and stream chunks through the socket', async () => {
    const socket = clientSocket();

    await connect(socket);
    await socket.sendResponses?.([{ content: 'hi' }]);
    await socket.sendStream?.('m1', 'partial', false);

    expect(socket.emit.mock.calls).toStrictEqual([
      ['ready', { conversationId: 'c1', userId: 'u1' }],
      ['send_responses', [{ content: 'hi' }]],
      ['send_stream', { content: 'partial', isDone: false, messageId: 'm1' }],
    ]);
  });

  it('on send_init, moves both chains to the conversation sent and runs the init chain', async () => {
    const socket = clientSocket();
    await connect(socket);
    const otherConversation = { _id: 'c2' };
    findConversation.mockResolvedValueOnce(otherConversation);

    await socket.handlers['send_init']?.({ conversationId: 'c2' });

    const [init, reply] = chains;
    expect(findConversation).toHaveBeenLastCalledWith('c2');
    expect(init?.setConversation).toHaveBeenCalledWith(otherConversation);
    expect(reply?.setConversation).toHaveBeenCalledWith(otherConversation);
    expect(init?.execute).toHaveBeenCalledWith({ conversationId: 'c2' });
    expect(reply?.execute).not.toHaveBeenCalled();
  });

  it('on send_init of an unknown conversation, disconnects', async () => {
    const socket = clientSocket();
    await connect(socket);
    findConversation.mockResolvedValueOnce(null);

    await socket.handlers['send_init']?.({ conversationId: 'unknown' });

    expect(socket.disconnect).toHaveBeenCalledOnce();
    expect(chains[0]?.execute).not.toHaveBeenCalled();
  });

  it('on send_userMessage, runs the reply chain', async () => {
    const socket = clientSocket();
    await connect(socket);

    await socket.handlers['send_userMessage']?.({ text: 'Hello' });

    expect(chains[1]?.execute).toHaveBeenCalledWith({ text: 'Hello' });
    expect(chains[0]?.execute).not.toHaveBeenCalled();
  });
});
