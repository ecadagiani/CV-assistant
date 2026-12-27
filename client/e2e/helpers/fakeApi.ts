/**
 * A stand-in for the API: POST /api/start and the chat socket, in the shapes of the contract. A test chooses what the
 * server answers, then reads what the page sent. All the content is fictional.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'socket.io';

import { once } from 'node:events';
import { createServer } from 'node:http';
import { json } from 'node:stream/consumers';
import { Server } from 'socket.io';

import type { ClientToServerEvents, ServerToClientEvents, Unvalidated } from '@cv-assistant/contract/events.ts';
import type {
  ChatButton,
  ServerResponses,
  StartRequest,
  StartResponse,
  StreamChunk,
  UserMessage,
} from '@cv-assistant/contract/payloads.ts';

import { FAKE_API_PORT } from './ports.ts';

/** The connection of one visitor, for a handler to answer on. */
export type ChatSocket = {
  conversationId: string;
  sendResponses: (responses: ServerResponses) => void;
  sendStream: (chunk: StreamChunk) => void;
};

/** What the server answers. A test can replace any of them at any time, in `api.handlers`. */
type Handlers = {
  /** How long the server refuses a new connection, in ms, or null to accept it. */
  block: () => null | number;
  /** The page is ready for the greeting. */
  init: (socket: ChatSocket) => void;
  /** POST /api/start: the answer, or the HTTP status that refuses the request. */
  start: (request: StartRequest) => number | Promise<StartResponse> | StartResponse;
  userMessage: (message: UserMessage, socket: ChatSocket) => void;
};

/** Opens a new conversation, then neither greets nor answers. */
const SILENT_SERVER: Handlers = {
  block: () => null,
  init: () => undefined,
  start: () => ({ conversationId: 'conversation-1', responses: [], userSecret: 'secret-1' }),
  userMessage: () => undefined,
};

/** The suggested reply that ends an answer: the tests wait for it to know that the answer is complete. */
export const SKILLS_BUTTON: ChatButton = { text: { en: 'Skills', fr: 'Compétences' } };

/** What a test changes, and what it reads: each list starts with the oldest. */
export type FakeApi = {
  close: () => Promise<void>;
  /** When each connection to the chat arrived, accepted or not, as Date.now() gives it. */
  connectionTimes: number[];
  /** Cuts the chat, and refuses every connection until `goOnline`. */
  goOffline: () => void;
  goOnline: () => void;
  handlers: Handlers;
  startRequests: StartRequest[];
  userMessages: UserMessage[];
  /** Waits until all the messages already sent, both ways, have arrived: a test can then say that nothing else came. */
  waitForMessagesInFlight: () => Promise<void>;
};

type ServerSocket = Socket<Unvalidated<ClientToServerEvents>, ServerToClientEvents>;

export async function startFakeApi(handlers: Partial<Handlers>): Promise<FakeApi> {
  let isOnline = true;
  const server = createServer((request, response) => {
    answerRequest(api, request, response).catch(() => response.writeHead(400).end());
  });
  const io = new Server<Unvalidated<ClientToServerEvents>, ServerToClientEvents>(server, {
    allowRequest: (_request, decide) => {
      decide(null, isOnline);
    },
    cors: { origin: '*' },
    pingInterval: 100, // often, for waitForMessagesInFlight
    pingTimeout: 60_000, // a test that moves the clock of the page skips pings, and must stay connected
  });
  const connectedSockets = () => [...io.sockets.sockets.values()];

  const api: FakeApi = {
    close: async () => {
      const isClosed = io.close();
      // Firefox opens connections ahead of its requests: the server would wait 30 seconds for a silent one
      server.closeAllConnections();
      await isClosed;
    },
    connectionTimes: [],
    goOffline: () => {
      isOnline = false;
      // like a network failure: io.disconnectSockets() would tell the page
      for (const { conn } of connectedSockets()) conn.close();
    },
    goOnline: () => {
      isOnline = true;
    },
    handlers: { ...SILENT_SERVER, ...handlers },
    startRequests: [],
    userMessages: [],
    waitForMessagesInFlight: async () => {
      const sockets = connectedSockets();
      if (sockets.length === 0) throw new Error('No page is connected');
      await Promise.all(sockets.map(pingPage));
    },
  };
  io.on('connection', (socket) => {
    acceptConnection(api, socket);
  });

  server.listen(FAKE_API_PORT);
  await once(server, 'listening');
  return api;
}

async function answerRequest(api: FakeApi, request: IncomingMessage, response: ServerResponse): Promise<void> {
  // the page comes from another port: before it posts, the browser asks with OPTIONS whether it may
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

  const body = (await json(request)) as StartRequest; // not validated: the tests check what the page sent
  api.startRequests.push(body);
  const answer = await api.handlers.start(body);
  if (typeof answer === 'number') response.writeHead(answer).end();
  else response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer));
}

function acceptConnection(api: FakeApi, socket: ServerSocket): void {
  api.connectionTimes.push(Date.now());
  const retryDelay = api.handlers.block();
  if (retryDelay !== null) {
    socket.emit('blocked', { 'retry-ms': retryDelay });
    socket.disconnect();
    return;
  }

  const visitor = socket.handshake.auth as { conversationId: string; userSecret: string };
  const chatSocket: ChatSocket = {
    conversationId: visitor.conversationId,
    sendResponses: (responses) => {
      socket.emit('send_responses', responses);
    },
    sendStream: (chunk) => {
      socket.emit('send_stream', chunk);
    },
  };
  socket.on('send_init', () => {
    api.handlers.init(chatSocket);
  });
  socket.on('send_userMessage', (payload) => {
    const message = payload as UserMessage; // not validated either
    api.userMessages.push(message);
    api.handlers.userMessage(message, chatSocket);
  });
  socket.emit('ready');
}

/** Resolves on the answer to the next ping: both travel behind the messages that their side has already sent. */
async function pingPage({ conn }: ServerSocket): Promise<void> {
  let packet: { type: string };
  do {
    [packet] = (await once(conn, 'packetCreate')) as [{ type: string }];
  } while (packet.type !== 'ping');
  await once(conn, 'heartbeat');
}

/** Leaves the next message of the visitor without an answer, and gives the socket for the test to answer it. */
export function holdNextMessage({ handlers }: FakeApi): Promise<ChatSocket> {
  const { userMessage } = handlers;
  return new Promise((resolve) => {
    handlers.userMessage = (_message, socket) => {
      handlers.userMessage = userMessage;
      resolve(socket);
    };
  });
}
