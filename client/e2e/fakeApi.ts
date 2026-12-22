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

type Handlers = {
  init: (socket: ChatSocket) => void;
  start: (body: Record<string, unknown>) => StartResponse;
  userMessage: (message: UserMessage, socket: ChatSocket) => void;
};

export type FakeApi = {
  close: () => Promise<void>;
  handlers: Handlers;
  /**
   * Resolves once the client answers a heartbeat sent after this call. The answer travels on the socket behind
   * every message the client sent before it, so they have all arrived: a barrier for asserting that nothing came.
   */
  roundTrip: () => Promise<void>;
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
  const fakeApi: FakeApi = {
    close: () => Promise.resolve(),
    handlers,
    roundTrip: () => Promise.reject(new Error('no client is connected')),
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

  // a short heartbeat, for roundTrip: the server sends the next ping only once the client answered the previous one
  const io = new Server<Unvalidated<ClientToServerEvents>, ServerToClientEvents>(server, {
    cors: { origin: '*' },
    pingInterval: 100,
  });
  io.on('connection', (socket) => {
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
