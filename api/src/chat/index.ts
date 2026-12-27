import type { ClientToServerEvents, ServerToClientEvents, Unvalidated } from '@cv-assistant/contract/events.ts';
import type { Server as HttpServer } from 'node:http';
import type { Socket } from 'socket.io';

import { Server } from 'socket.io';
import { z } from 'zod';

import type { ChatSocket, Visitor } from './types.ts';

import { FRONT_URL, IS_PRODUCTION } from '../config.ts';
import { SUPPORTED_LANGUAGES } from '../constants.ts';
import { findConversation } from '../controllers/conversationController.ts';
import { rateLimiters } from '../infra/rateLimiters.ts';
import { logError, logInfo } from '../utils/logger.ts';
import { validObjectId } from '../utils/objectId.ts';
import { greetVisitor } from './greet.ts';
import { logContextOf } from './logContext.ts';
import { replyToVisitor } from './reply.ts';
import { loadConversation } from './storedConversation.ts';

/** The API sends its dates as Date objects, which Socket.IO serializes. Nothing received is trusted. */
export type VisitorSocket = Socket<Unvalidated<ClientToServerEvents>, ServerToClientEvents<Date | string>>;

const authSchema = z.object({
  conversationId: z.custom<string>((id) => validObjectId(id) !== undefined),
  userSecret: z.string(),
});
const initSchema = z.object({
  language: z.enum(SUPPORTED_LANGUAGES).optional().catch(undefined),
});

/** Opens the chat on the HTTP server. A page connects to it with what `/api/start` gave it. */
export function attachChat(server: HttpServer): Server {
  const io = new Server(server, { cors: { methods: ['GET', 'POST'], origin: FRONT_URL } });
  io.on('connection', connectVisitor);
  return io;
}

/** Never rejects, like the other listeners: an unhandled rejection would end the process, for every visitor. */
export async function connectVisitor(socket: VisitorSocket): Promise<void> {
  try {
    const chatSocket = toChatSocket(socket);
    const permission = await rateLimiters.connectionPerIp.request(chatSocket.address);
    if (!permission.isAllowed) {
      socket.emit('blocked', { 'retry-ms': permission.retryAfterMs });
      socket.disconnect();
      return;
    }

    const { conversationId, userSecret } = authSchema.parse(socket.handshake.auth);
    const { conversation } = await findConversation({ conversationId, userSecret });
    if (!conversation) throw new Error(`Not a conversation of this visitor: ${conversationId}`);
    const visitor: Visitor = { conversation: await loadConversation(conversation._id), socket: chatSocket };

    socket.on('send_init', (payload) => openPage(socket, visitor, payload));
    socket.on('send_userMessage', (payload) => replyToVisitor(visitor, payload));
    socket.emit('ready');
    logInfo(logContextOf(visitor.conversation), 'Visitor connected');
  } catch (error) {
    logError({}, 'Connection refused', error);
    socket.disconnect();
  }
}

/** Greets the visitor, whose page has just opened. A read-only page never asks for it. */
export async function openPage(socket: VisitorSocket, visitor: Visitor, payload: unknown): Promise<void> {
  try {
    const { language } = initSchema.parse(payload);
    await greetVisitor(visitor, language);
  } catch (error) {
    logError(logContextOf(visitor.conversation), 'The page could not be opened', error);
    socket.disconnect();
  }
}

function toChatSocket(socket: VisitorSocket): ChatSocket {
  return {
    address: getVisitorAddress(socket),
    sendResponses(serverResponses) {
      socket.emit('send_responses', serverResponses);
    },
    sendStream(sentResponseId, content, isDone) {
      socket.emit('send_stream', { content, isDone, messageId: sentResponseId });
    },
  };
}

/** The same address as `req.ip` on the HTTP routes: Socket.IO has no `trust proxy` of its own (see startup/app.ts). */
function getVisitorAddress({ handshake: { address, headers } }: VisitorSocket): string {
  // a single address, because nginx replaces the header. Without nginx, anyone could write it
  const forwardedFor = headers['x-forwarded-for'];
  return IS_PRODUCTION && typeof forwardedFor === 'string' ? forwardedFor : address;
}
