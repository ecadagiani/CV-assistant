import type { ClientToServerEvents, ServerToClientEvents, Unvalidated } from '@cv-assistant/contract/events.ts';
import type { Server as HttpServer } from 'node:http';
import type { Socket } from 'socket.io';

import { Server } from 'socket.io';
import { z } from 'zod';

import type { ChatSocket, Visitor } from './types.ts';

import { FRONT_URL, IS_PRODUCTION } from '../config.ts';
import { SUPPORTED_LANGUAGES } from '../constants.ts';
import { rateLimiters } from '../infra/rateLimiters.ts';
import { UserModel } from '../models/user.ts';
import { logError, logInfo } from '../utils/logger.ts';
import { validObjectId } from '../utils/objectId.ts';
import { greetVisitor } from './greet.ts';
import { logContextOf } from './logContext.ts';
import { replyToVisitor } from './reply.ts';
import { loadConversation } from './storedConversation.ts';

/** The API sends its dates as Date objects, which Socket.IO serializes. Nothing received is trusted. */
export type VisitorSocket = Socket<Unvalidated<ClientToServerEvents>, ServerToClientEvents<Date | string>>;

const objectId = z.custom<string>((id) => validObjectId(id) !== undefined);
const authSchema = z.object({ conversationId: objectId, userId: objectId });
const initSchema = z.object({
  conversationId: objectId,
  incognitoMode: z.boolean().optional(),
  language: z.enum(SUPPORTED_LANGUAGES).optional().catch(undefined),
});

/** Opens the chat on the HTTP server. A page connects to it with the ids that `/api/start` gave it. */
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

    const { conversationId, userId } = authSchema.parse(socket.handshake.auth);
    if (!(await UserModel.exists({ _id: userId }))) throw new Error(`Unknown user: ${userId}`);
    const visitor: Visitor = { conversation: await loadConversation(conversationId), socket: chatSocket };

    socket.on('send_init', (payload) => enterConversation(socket, visitor, payload));
    socket.on('send_userMessage', (payload) => replyToVisitor(visitor, payload));
    socket.emit('ready', { conversationId, userId });
    logInfo({ conversationId, userId }, 'Visitor connected');
  } catch (error) {
    logError({}, 'Connection refused', error);
    socket.disconnect();
  }
}

/** Moves the visitor to the conversation that their page shows, a new one when they start again, and greets them. */
export async function enterConversation(socket: VisitorSocket, visitor: Visitor, payload: unknown): Promise<void> {
  try {
    const { conversationId, incognitoMode, language } = initSchema.parse(payload);
    visitor.conversation = await loadConversation(conversationId);
    // incognito mode leaves no trace, and a greeting is stored
    if (!incognitoMode) await greetVisitor(visitor, language);
  } catch (error) {
    logError(logContextOf(visitor.conversation), 'The conversation could not be opened', error);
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
