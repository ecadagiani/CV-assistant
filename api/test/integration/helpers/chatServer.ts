/** The chat server of a test file, and the connections that the tests open to it. */
import type { AddressInfo } from 'node:net';
import type { Socket } from 'socket.io-client';

import { once } from 'node:events';
import { createServer } from 'node:http';
import { io } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, expect, vi } from 'vitest';

import { attachChat } from '../../../src/chat/index.ts';
import { rateLimiters } from '../../../src/infra/rateLimiters.ts';
import { EVENT_TIMEOUT_MS, nextEvent } from './chatEvents.ts';

let chatServer: ReturnType<typeof attachChat> | undefined;
let serverUrl = '';
const openSockets: Socket[] = [];

/** Serves the chat while the test file runs. To call at its top level, after useTestDatabase. */
export function useChatServer(): void {
  beforeAll(async () => {
    const httpServer = createServer();
    chatServer = attachChat(httpServer);
    httpServer.listen(0);
    await once(httpServer, 'listening');
    const { port } = httpServer.address() as AddressInfo;
    serverUrl = `http://localhost:${String(port)}`;
  });

  afterEach(() => {
    for (const socket of openSockets.splice(0)) socket.disconnect();
  });

  afterAll(async () => {
    await chatServer?.close(); // and the HTTP server under it
  });
}

/** What a page connects with. A test can send anything in its place. */
type PageAuth = { conversationId: unknown; userSecret: unknown };

/** Opens a connection that the server may refuse. `forwardedFor` is the address that a proxy would add. */
export function openSocket({ conversationId, userSecret }: PageAuth, forwardedFor?: string): Socket {
  const socket = io(serverUrl, {
    auth: { conversationId, userSecret },
    ...(forwardedFor && { extraHeaders: { 'X-Forwarded-For': forwardedFor } }),
    reconnection: false,
    transports: ['websocket'],
  });
  openSockets.push(socket);
  return socket;
}

/** Opens a connection, and waits until the server accepts it. */
export async function connectSocket(ids: PageAuth): Promise<Socket> {
  await resetConnectionLimit();
  const socket = openSocket(ids);
  await nextEvent(socket, 'ready');
  return socket;
}

/** Closes a connection, and waits until the server knows it. */
export async function disconnect(socket: Socket): Promise<void> {
  const { id = '' } = socket;
  socket.disconnect();
  await vi.waitFor(() => {
    expect(chatServer?.sockets.sockets.has(id)).toBe(false);
  }, EVENT_TIMEOUT_MS);
}

/** An IP opens at most 10 connections a second, and every test comes from this computer. */
export async function resetConnectionLimit(): Promise<void> {
  const { memory } = rateLimiters.connectionPerIp;
  await Promise.all(['127.0.0.1', '::1', '::ffff:127.0.0.1'].map((address) => memory.delete(address)));
}
