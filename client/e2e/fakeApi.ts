/**
 * A scripted stand-in for the API, for the browser tests: POST /api/start and the chat socket.
 * Each test sets how it answers and reads what the client sent. Shapes follow
 * api/src/routes/startRoute and api/src/chat (fictional content).
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Server, type Socket } from 'socket.io';

/** The browser tests run the client with VITE_API_URL pointing to this port (playwright.config.ts). */
export const FAKE_API_PORT = 3101;

export interface ServerMessage {
  content?: unknown;
  date: string;
  id: string;
  isUser?: boolean;
  noDelay?: boolean;
  type: string;
}

export interface ServerResponses {
  buttons?: { payload: string; text: { en: string; fr: string } | string }[];
  input?: { data: Record<string, unknown>; type: string } | null;
  keepWaiting?: boolean;
  language?: string;
  responses: ServerMessage[];
}

export interface StartData extends ServerResponses {
  conversationId: string;
  userId: string;
}

export interface UserMessage {
  content: Record<string, unknown>;
  language: string;
  type: string;
}

/** The server side of the chat socket, as the handlers of a test see it. */
export interface ChatSocket {
  sendResponses: (responses: ServerResponses) => void;
  sendStream: (messageId: string, content: string, isDone: boolean) => void;
}

interface Handlers {
  init: (socket: ChatSocket) => void;
  start: (body: Record<string, unknown>) => StartData;
  userMessage: (message: UserMessage, socket: ChatSocket) => void;
}

export interface FakeApi {
  close: () => Promise<void>;
  handlers: Handlers;
  /** Bodies of the POST /api/start requests, oldest first. */
  startRequests: Record<string, unknown>[];
  /** Messages the visitor sent on the socket, oldest first. */
  userMessages: UserMessage[];
}

function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    request.on('end', () => {
      resolve(JSON.parse(body || '{}') as Record<string, unknown>);
    });
    request.on('error', reject);
  });
}

function toChatSocket(socket: Socket): ChatSocket {
  return {
    sendResponses: (responses) => {
      socket.emit('send_responses', responses);
    },
    sendStream: (messageId, content, isDone) => {
      socket.emit('send_stream', { content, isDone, messageId });
    },
  };
}

export async function startFakeApi(handlers: Handlers): Promise<FakeApi> {
  const fakeApi: FakeApi = {
    close: () => Promise.resolve(),
    handlers,
    startRequests: [],
    userMessages: [],
  };

  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (request.method === 'OPTIONS') {
      response.writeHead(204).end();
      return;
    }
    if (request.method !== 'POST' || request.url !== '/api/start') {
      response.writeHead(404).end();
      return;
    }
    readJson(request)
      .then((body) => {
        fakeApi.startRequests.push(body);
        response
          .writeHead(200, { 'Content-Type': 'application/json' })
          .end(JSON.stringify(fakeApi.handlers.start(body)));
      })
      .catch(() => {
        response.writeHead(400).end();
      });
  });

  const io = new Server(server, { cors: { origin: '*' } });
  io.on('connection', (socket) => {
    const chatSocket = toChatSocket(socket);
    socket.on('send_init', () => {
      fakeApi.handlers.init(chatSocket);
    });
    socket.on('send_userMessage', (message: UserMessage) => {
      fakeApi.userMessages.push(message);
      fakeApi.handlers.userMessage(message, chatSocket);
    });
    socket.emit('ready', socket.handshake.auth);
  });

  await new Promise<void>((resolve) => {
    server.listen(FAKE_API_PORT, resolve);
  });
  fakeApi.close = () =>
    new Promise((resolve) => {
      void io.close(() => {
        resolve();
      });
    });
  return fakeApi;
}
