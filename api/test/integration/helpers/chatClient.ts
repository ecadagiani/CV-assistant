import type { UserMessageType } from '@cv-assistant/contract/constants.ts';
import type { ServerMessage, ServerResponses, StreamChunk } from '@cv-assistant/contract/payloads.ts';
/**
 * A real Socket.IO server running the chat middlewares, and a visitor that talks to it.
 * The external services are faked by test/integration/setup.ts.
 */
import type { AddressInfo } from 'node:net';
import type { Socket as ClientSocket } from 'socket.io-client';

import { createServer } from 'node:http';
import { io as connectClient } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, expect, vi } from 'vitest';

import { attachChat } from '../../../src/chat/index.ts';
import { USER_MESSAGE_TYPE } from '../../../src/constants.ts';
import { DFdetectIntent } from '../../../src/controllers/nluController.ts';
import { rateLimiters } from '../../../src/infra/rateLimiters.ts';
import { ConversationModel } from '../../../src/models/conversation.ts';
import { UserModel } from '../../../src/models/user.ts';

export type Visitor = {
  conversationId: string;
  socket: ClientSocket;
  userId: string;
};

type VisitorOptions = {
  country?: string;
  ipAddress?: string;
  language?: string;
};

/** How long a test waits for the server: an event, a saved document. */
export const EVENT_TIMEOUT_MS = 5000;

let socketServer: ReturnType<typeof attachChat> | undefined;
let serverUrl = '';
const openSockets: ClientSocket[] = [];

/** Starts the socket server for the test file. Call it after useTestDatabase. */
export function useChatServer(): void {
  beforeAll(async () => {
    const server = createServer();
    socketServer = attachChat(server);
    await new Promise<void>((resolve) => {
      server.listen(0, resolve);
    });
    const { port } = server.address() as AddressInfo;
    serverUrl = `http://localhost:${String(port)}`;
  });

  afterEach(() => {
    for (const socket of openSockets.splice(0)) socket.disconnect();
  });

  afterAll(async () => {
    // closes the Socket.IO server and the HTTP server under it
    await socketServer?.close();
  });
}

export function nextEvent<T = ServerResponses>(socket: ClientSocket, event = 'send_responses'): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`No '${event}' event within ${String(EVENT_TIMEOUT_MS)} ms`));
    }, EVENT_TIMEOUT_MS);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

/** Collects the next `count` send_responses events of the visitor, with one listener so that none is missed. */
export function eventsAfter(visitor: Visitor, count: number): Promise<ServerResponses[]> {
  return new Promise((resolve) => {
    const events: ServerResponses[] = [];
    const onEvent = (event: ServerResponses): void => {
      events.push(event);
      if (events.length < count) return;
      visitor.socket.off('send_responses', onEvent);
      resolve(events);
    };
    visitor.socket.on('send_responses', onEvent);
  });
}

/** Resolves with the events received during `durationMs`: for the cases where the server stays silent. */
export function eventsDuring<T = ServerResponses>(
  socket: ClientSocket,
  durationMs: number,
  event = 'send_responses',
): Promise<T[]> {
  return new Promise((resolve) => {
    const received: T[] = [];
    const onEvent = (payload: T): void => {
      received.push(payload);
    };
    socket.on(event, onEvent);
    setTimeout(() => {
      socket.off(event, onEvent);
      resolve(received);
    }, durationMs);
  });
}

export function collectStream(socket: ClientSocket): Promise<StreamChunk[]> {
  return new Promise((resolve, reject) => {
    const events: StreamChunk[] = [];
    const timer = setTimeout(() => {
      reject(new Error('The LLM stream did not finish'));
    }, EVENT_TIMEOUT_MS);
    const onStream = (event: StreamChunk): void => {
      events.push(event);
      if (event.isDone) {
        clearTimeout(timer);
        socket.off('send_stream', onStream);
        resolve(events);
      }
    };
    socket.on('send_stream', onStream);
  });
}

let visitorCount = 0;

function nextVisitorIp(): string {
  visitorCount += 1;
  return `10.250.${String(Math.floor(visitorCount / 250))}.${String(visitorCount % 250)}`;
}

/**
 * Creates a visitor and a conversation, as the POST /api/start route does. Each visitor gets its
 * own IP by default: the LLM quota and the bans are per IP.
 */
export async function createVisitor({
  country,
  ipAddress = nextVisitorIp(),
  language = 'en',
}: VisitorOptions = {}): Promise<{ conversationId: string; userId: string }> {
  const user = await UserModel.create({});
  const conversation = await ConversationModel.create({
    ip: { address: ipAddress, country },
    language,
    user: user._id,
  });
  user.conversations.push(conversation._id);
  await user.save();
  return { conversationId: conversation._id.toString(), userId: user._id.toString() };
}

/** Every test socket comes from the loopback address, limited to 10 connections per second by the server. */
export async function resetConnectionLimit(): Promise<void> {
  const limiter = rateLimiters.socketConnectionPerIp.rateLimiter;
  await Promise.all(['127.0.0.1', '::1', '::ffff:127.0.0.1'].map((address) => limiter.delete(address)));
}

export function openSocket(conversationId: string, userId: string): ClientSocket {
  const socket = connectClient(serverUrl, {
    auth: { conversationId, userId },
    reconnection: false,
    transports: ['websocket'],
  });
  openSockets.push(socket);
  return socket;
}

export async function connectSocket(conversationId: string, userId: string): Promise<ClientSocket> {
  await resetConnectionLimit();
  const socket = openSocket(conversationId, userId);
  await nextEvent(socket, 'ready');
  return socket;
}

export async function connectVisitor(options: VisitorOptions = {}): Promise<Visitor> {
  const { conversationId, userId } = await createVisitor(options);
  const socket = await connectSocket(conversationId, userId);
  return { conversationId, socket, userId };
}

/** Closes the connection of the visitor, and resolves once the server knows it. */
export async function disconnect({ socket }: Visitor): Promise<void> {
  const { id = '' } = socket;
  socket.disconnect();
  await vi.waitFor(() => {
    expect(socketServer?.sockets.sockets.has(id)).toBe(false);
  }, EVENT_TIMEOUT_MS);
}

/**
 * The server sends its responses, then frees the one-reply-at-a-time lock of the user: a message
 * sent in between is dropped without an answer. A visitor never types that fast, a test does.
 */
export async function waitForReplyLock(userId: string): Promise<void> {
  const { oneReplyAtTimePerUser } = rateLimiters;
  await vi.waitFor(async () => {
    const limit = await oneReplyAtTimePerUser.rateLimiter.get(userId);
    expect(limit?.consumedPoints ?? 0).toBeLessThanOrEqual(0);
  }, EVENT_TIMEOUT_MS);
}

/**
 * Sends a message and resolves with the answer once the reply chain has finished: the server
 * sends the answer before it saves the message, and frees the reply lock at the end of the chain.
 */
export async function ask(
  visitor: Visitor,
  content: Record<string, string>,
  type: UserMessageType = USER_MESSAGE_TYPE.DEFAULT,
): Promise<ServerResponses> {
  await waitForReplyLock(visitor.userId);
  const answerPromise = nextEvent(visitor.socket);
  visitor.socket.emit('send_userMessage', { content, type });
  const answer = await answerPromise;
  await waitForReplyLock(visitor.userId);
  return answer;
}

/** The next free text is recognized by Dialogflow as this intent (a fallback when isFallback). */
export function scriptIntent(
  displayName: string,
  {
    isFallback = false,
    parameters = null,
  }: { isFallback?: boolean; parameters?: Awaited<ReturnType<typeof DFdetectIntent>>['parameters'] } = {},
): void {
  vi.mocked(DFdetectIntent).mockResolvedValueOnce({ intent: { displayName, isFallback }, parameters });
}

export function scriptFallbackIntent(): void {
  scriptIntent('Default Fallback Intent', { isFallback: true });
}

export function contentOf(response: ServerMessage | undefined): unknown {
  return response && 'content' in response ? response.content : undefined;
}
