/**
 * A scripted stand-in for the API, for the browser tests: POST /api/start and the chat socket.
 * Each test sets how it answers and reads what the client sent, in the shapes of the contract
 * shared with the API (fictional content).
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Socket } from 'socket.io';

import { createServer } from 'node:http';
import { Server } from 'socket.io';

import type { ClientToServerEvents, ServerToClientEvents, Unvalidated } from '@cv-assistant/contract/events.ts';
import type { ServerResponses, StartResponse, UserMessage } from '@cv-assistant/contract/payloads.ts';

import { FAKE_API_PORT } from './ports.ts';

/** The server side of the chat socket, as the handlers of a test see it. */
export type ChatSocket = {
  /** The conversation that the client joined with this connection. */
  conversationId: string;
  sendResponses: (responses: ServerResponses) => void;
  sendStream: (messageId: string, content: string, isDone: boolean) => void;
};

/**
 * Streams the text of an answer that the LLM writes, word by word, as ServerResponses describes it: all at once, or with
 * wordDelay milliseconds between two words.
 * @returns the function that ends the answer, with the complete message: a test calls it once it has seen the text
 */
export function streamAnswer(socket: ChatSocket, answer: ServerResponses, wordDelay = 0): () => void {
  const [streamed] = answer.responses;
  if (streamed?.type !== 'LLM_RESPONSE') throw new TypeError('The first response of a streamed answer is its text');
  const { content, id } = streamed;
  socket.sendResponses({
    buttons: [],
    keepWaiting: true,
    responses: [{ ...streamed, content: { ...content, text: '' }, noDelay: true }],
  });
  const words = content.text.split(' ');
  words.forEach((_word, index) => {
    const sendWord = () => {
      socket.sendStream(id, words.slice(0, index + 1).join(' '), index === words.length - 1);
    };
    if (wordDelay) setTimeout(sendWord, index * wordDelay);
    else sendWord();
  });
  return () => {
    socket.sendResponses({ ...answer, completesResponseId: id });
  };
}

/**
 * Leaves the next message of the visitor without an answer, for the test to give it.
 * @returns the socket that this message comes on: the ones after it are answered as before
 */
export function holdNextMessage({ handlers }: FakeApi): Promise<ChatSocket> {
  const { userMessage } = handlers;
  return new Promise((resolve) => {
    handlers.userMessage = (_message, socket) => {
      handlers.userMessage = userMessage;
      resolve(socket);
    };
  });
}

type Handlers = {
  /** How long the server refuses a new connection, in ms: it closes it at once. Without it, or with null, it takes it. */
  block?: () => null | number;
  init: (socket: ChatSocket) => void;
  /** The answer of /api/start, at once or later, or the HTTP status that refuses the request. */
  start: (body: Record<string, unknown>) => number | Promise<StartResponse> | StartResponse;
  userMessage: (message: UserMessage, socket: ChatSocket) => void;
};

export type FakeApi = {
  close: () => Promise<void>;
  /** When each connection of the chat arrived, blocked or not, as Date.now() gives it, oldest first. */
  connectionTimes: number[];
  handlers: Handlers;
  /**
   * Resolves once the client answers a heartbeat sent after this call. The answer travels on the socket behind
   * every message the client sent before it, so they have all arrived: a barrier for asserting that nothing came.
   */
  roundTrip: () => Promise<void>;
  /** Cuts the chat, and refuses every new connection until it is set to false. */
  setDown: (isDown: boolean) => void;
  /** Bodies of the POST /api/start requests, oldest first. */
  startRequests: Record<string, unknown>[];
  /** Messages the visitor sent on the socket, oldest first. */
  userMessages: UserMessage[];
};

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

function toChatSocket(socket: Socket<Unvalidated<ClientToServerEvents>, ServerToClientEvents>): ChatSocket {
  return {
    conversationId: (socket.handshake.auth as { conversationId: string }).conversationId,
    sendResponses: (responses) => {
      socket.emit('send_responses', responses);
    },
    sendStream: (messageId, content, isDone) => {
      socket.emit('send_stream', { content, isDone, messageId });
    },
  };
}

/** Resolves on the answer of the client to the first ping that the connection sends after this call. */
function roundTrip(connection: Socket['conn']): Promise<void> {
  return new Promise((resolve) => {
    const onPacketCreate = (packet: { type: string }) => {
      if (packet.type !== 'ping') return;
      connection.off('packetCreate', onPacketCreate);
      connection.once('heartbeat', () => {
        resolve();
      });
    };
    connection.on('packetCreate', onPacketCreate);
  });
}

export async function startFakeApi(handlers: Handlers): Promise<FakeApi> {
  let isDown = false;
  const fakeApi: FakeApi = {
    close: () => Promise.resolve(),
    connectionTimes: [],
    handlers,
    roundTrip: () => Promise.reject(new Error('no client is connected')),
    setDown: () => undefined,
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
      .then(async (body) => {
        fakeApi.startRequests.push(body);
        const answer = await fakeApi.handlers.start(body);
        if (typeof answer === 'number') response.writeHead(answer).end();
        else response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer));
      })
      .catch(() => {
        response.writeHead(400).end();
      });
  });

  // a short heartbeat, for roundTrip: the server sends the next ping only once the client answered the previous one
  const io = new Server<Unvalidated<ClientToServerEvents>, ServerToClientEvents>(server, {
    allowRequest: (_request, decide) => {
      decide(null, !isDown);
    },
    cors: { origin: '*' },
    pingInterval: 100,
    // a test that moves the clock of the page jumps over heartbeats: this silence must not cut its connection
    pingTimeout: 60_000,
  });
  fakeApi.setDown = (isDownFromNow) => {
    isDown = isDownFromNow;
    // as a network that fails: the client is not told, unlike with io.disconnectSockets()
    if (isDown) for (const socket of io.sockets.sockets.values()) socket.conn.close();
  };
  io.on('connection', (socket) => {
    fakeApi.connectionTimes.push(Date.now());
    const retryDelay = fakeApi.handlers.block?.() ?? null;
    if (retryDelay !== null) {
      socket.emit('blocked', { 'retry-ms': retryDelay });
      socket.disconnect();
      return;
    }
    const chatSocket = toChatSocket(socket);
    fakeApi.roundTrip = () => roundTrip(socket.conn);
    socket.on('send_init', () => {
      fakeApi.handlers.init(chatSocket);
    });
    socket.on('send_userMessage', (payload) => {
      // the client under test is trusted to follow the contract: the tests assert what it sent
      const message = payload as UserMessage;
      fakeApi.userMessages.push(message);
      fakeApi.handlers.userMessage(message, chatSocket);
    });
    socket.emit('ready', socket.handshake.auth as { conversationId: string; userId: string });
  });

  await new Promise<void>((resolve) => {
    server.listen(FAKE_API_PORT, resolve);
  });
  fakeApi.close = () =>
    new Promise((resolve) => {
      void io.close(() => {
        resolve();
      });
      // Firefox opens connections ahead of its requests: the server would wait 30 seconds for one that stays silent
      server.closeAllConnections();
    });
  return fakeApi;
}
