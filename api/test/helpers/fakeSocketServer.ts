/** Fakes of Socket.IO and of the middleware system, for the tests of the Socket.IO connection (src/chat/index.ts). */
import { vi } from 'vitest';

export type Handler = (...args: unknown[]) => Promise<void>;

type FakeChain = {
  conversation: unknown;
  errorMiddlewares: unknown[];
  execute: ReturnType<typeof vi.fn>;
  middlewares: unknown[];
  setConversation: ReturnType<typeof vi.fn>;
};

/** Every chain the code under test created: empty it before each test. */
export const chains: FakeChain[] = [];

/** Stands for the Server of socket.io: it keeps the handlers, so that a test calls them. */
export const FakeServer = vi.fn(
  class {
    handlers: Record<string, Handler> = {};
    on(event: string, handler: Handler) {
      this.handlers[event] = handler;
    }
  },
);

/** Stands for the middleware system: a chain records its middlewares instead of running them. */
export const FakeMiddlewareSystem = vi.fn(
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
  },
);

export type FakeClientSocket = {
  disconnect: ReturnType<typeof vi.fn>;
  emit: ReturnType<typeof vi.fn>;
  handlers: Record<string, Handler>;
  handshake: { address: string; auth: Record<string, string | undefined> };
  on: (event: string, handler: Handler) => void;
  sendResponses?: (responses: unknown) => Promise<void>;
  sendStream?: (messageId: string, content: string, isDone: boolean) => Promise<void>;
};

/** The ids of the visitor of clientSocket: strings of ObjectIds, as the server checks. */
export const FAKE_IDS = { conversationId: '0000000000000000000000c1', userId: '0000000000000000000000a1' };

export function clientSocket(auth: Record<string, string | undefined> = FAKE_IDS) {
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
