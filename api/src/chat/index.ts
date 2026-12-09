import type { ClientToServerEvents, ServerToClientEvents, Unvalidated } from '@cv-assistant/contract/events.ts';
import type { Server as HttpServer } from 'node:http';
import type { RateLimiterRes } from 'rate-limiter-flexible';
import type { Socket } from 'socket.io';

import { Server } from 'socket.io';

import type { ChatSocket } from './types.ts';

import rateLimiters from '../infra/rateLimiters/index.ts';
import Conversation from '../models/conversation/index.ts';
import User from '../models/user/index.ts';
import { logError, logInfo } from '../utils/logger/index.ts';
import { validObjectId } from '../utils/objectId/index.ts';
import changeLanguageMiddleware from './middlewares/changeLanguage/index.ts';
import checkBanIpSocketMiddleware from './middlewares/checkBanIp/index.ts';
import checkUserMessageMiddleware from './middlewares/checkUserMessage/index.ts';
import createInitMessageMiddleware from './middlewares/createInitMessage/index.ts';
import createMessageMiddleware from './middlewares/createMessage/index.ts';
import errorChatMiddleware from './middlewares/errorChat/index.ts';
import execActionsMiddleware from './middlewares/execActions/index.ts';
import findButtonsMiddleware from './middlewares/findButtons/index.ts';
import findInputMiddleware from './middlewares/findInput/index.ts';
import findIntentMiddleware from './middlewares/findIntent/index.ts';
import findTextResponsesMiddleware from './middlewares/findTextResponses/index.ts';
import llmResponseMiddleware from './middlewares/llmResponse/index.ts';
import populateConversationMiddleware from './middlewares/populateConversation/index.ts';
import { rateLimiteOneReplyAtTimeMiddleware, rateLimitSocketMiddleware } from './middlewares/rateLimit/index.ts';
import sendResponseMiddleware from './middlewares/sendResponse/index.ts';
import setInitBooleanMiddleware from './middlewares/setInitBoolean/index.ts';
import setQuestionIdMiddleware from './middlewares/setQuestionId/index.ts';
import setResponseIdMiddleware from './middlewares/setResponseId/index.ts';
import validateUserMessageMiddleware from './middlewares/validateUserMessage/index.ts';
import waitingMessageMiddleware from './middlewares/waitingMessage/index.ts';
import ChatMiddlewareSystem from './middlewareSystem/index.ts';

/** The API sends its dates as Date objects, which Socket.IO serializes. Nothing received is trusted. */
type VisitorSocket = Socket<Unvalidated<ClientToServerEvents>, ServerToClientEvents<Date | string>>;

/** What the visitor says to be, in the `auth` of the connection: unchecked. */
type Handshake = {
  conversationId?: unknown;
  userId?: unknown;
};

async function onConnection(socket: VisitorSocket): Promise<void> {
  // the auth object comes from the visitor: an id that is not the string of an ObjectId counts as missing
  const auth = socket.handshake.auth as Handshake;
  const userId = validObjectId(auth.userId);
  const conversationId = validObjectId(auth.conversationId);
  void logInfo({ userId }, 'try to connect');
  // rate limit of X connections per second per ip
  try {
    await rateLimiters.socketConnectionPerIp.consume(socket);
  } catch (err) {
    if (err instanceof Error) {
      void logError({ userId }, `on consume socketConnectionPerIp rateLimiter ip[${socket.handshake.address}]`, err);
    } else {
      // the rejection of the rate limiter
      socket.emit('blocked', { 'retry-ms': (err as RateLimiterRes).msBeforeNext });
    }
    socket.disconnect();
    return;
  }

  // validate userId and conversationId
  if (!userId || !conversationId) {
    socket.disconnect();
    return;
  }
  const userExist = await User.exists({ _id: userId });
  const conversation = await Conversation.findByIdWithPopulate(conversationId);
  if (!userExist || !conversation) {
    socket.disconnect();
    return;
  }

  void logInfo({ conversationId, userId }, 'connected');

  const chatSocket: ChatSocket = Object.assign(socket, {
    sendResponses: (serverResponses) => {
      socket.emit('send_responses', serverResponses);
    },
    sendStream: (messageId, content, isDone) => {
      socket.emit('send_stream', { content, isDone, messageId });
    },
  } satisfies Pick<ChatSocket, 'sendResponses' | 'sendStream'>);

  // INIT MIDDLEWARES
  const chatMiddlewareInitInstance = new ChatMiddlewareSystem(chatSocket, conversation);
  chatMiddlewareInitInstance.onError(errorChatMiddleware);

  chatMiddlewareInitInstance.use(createInitMessageMiddleware);
  chatMiddlewareInitInstance.use(setInitBooleanMiddleware);
  chatMiddlewareInitInstance.use(setQuestionIdMiddleware);
  chatMiddlewareInitInstance.use(setResponseIdMiddleware);
  chatMiddlewareInitInstance.use(findTextResponsesMiddleware);
  chatMiddlewareInitInstance.use(findButtonsMiddleware);
  chatMiddlewareInitInstance.use(findInputMiddleware);
  chatMiddlewareInitInstance.use(sendResponseMiddleware);

  // REPLY MIDDLEWARES
  const chatMiddlewareReplyInstance = new ChatMiddlewareSystem(chatSocket, conversation);
  chatMiddlewareReplyInstance.onError(errorChatMiddleware);

  chatMiddlewareReplyInstance.use(rateLimitSocketMiddleware);
  chatMiddlewareReplyInstance.use(checkBanIpSocketMiddleware);
  chatMiddlewareReplyInstance.use(rateLimiteOneReplyAtTimeMiddleware);
  chatMiddlewareReplyInstance.use(validateUserMessageMiddleware);
  chatMiddlewareReplyInstance.use(createMessageMiddleware);
  chatMiddlewareReplyInstance.use(waitingMessageMiddleware);
  chatMiddlewareReplyInstance.use(populateConversationMiddleware);
  chatMiddlewareReplyInstance.use(checkUserMessageMiddleware);
  chatMiddlewareReplyInstance.use(findIntentMiddleware);
  chatMiddlewareReplyInstance.use(setQuestionIdMiddleware);
  chatMiddlewareReplyInstance.use(changeLanguageMiddleware);
  chatMiddlewareReplyInstance.use(execActionsMiddleware);
  chatMiddlewareReplyInstance.use(setResponseIdMiddleware);
  chatMiddlewareReplyInstance.use(findTextResponsesMiddleware);
  chatMiddlewareReplyInstance.use(llmResponseMiddleware);
  chatMiddlewareReplyInstance.use(findButtonsMiddleware);
  chatMiddlewareReplyInstance.use(findInputMiddleware);
  chatMiddlewareReplyInstance.use(sendResponseMiddleware);

  socket.on('send_init', async (arg) => {
    // unchecked payload of the visitor: a payload without a valid conversation id finds no conversation
    const initConversationId = validObjectId((arg as { conversationId?: unknown } | null | undefined)?.conversationId);
    void logInfo({ conversationId: initConversationId, userId }, 'send_init');
    // Socket.IO does not catch the rejection of a listener: one left here would end the process
    try {
      const newConversation = initConversationId && (await Conversation.findByIdWithPopulate(initConversationId));
      if (!newConversation) {
        void logError({ conversationId: initConversationId, userId }, 'send_init - conversation not found');
        socket.disconnect();
        return;
      }
      chatMiddlewareInitInstance.setConversation(newConversation);
      chatMiddlewareReplyInstance.setConversation(newConversation);
      await chatMiddlewareInitInstance.execute(arg);
    } catch (err) {
      void logError({ conversationId: initConversationId, userId }, 'ERROR - socket send_init', err);
      socket.disconnect();
    }
  });

  socket.on('send_userMessage', (arg) => {
    void logInfo({ conversationId: chatMiddlewareReplyInstance.conversation._id, userId }, 'send_userMessage', arg);
    void chatMiddlewareReplyInstance.execute(arg);
  });

  // deepcode ignore NoEffectExpression: because it is a socket event
  socket.emit('ready', { conversationId, userId });
}

/** Attaches the chat to the HTTP server: each connection of a visitor gets its two middleware chains. */
function createSocket(server: HttpServer): Server {
  const io = new Server(server, {
    cors: {
      methods: ['GET', 'POST'],
      origin: process.env['FRONT_URL'],
    },
  });
  io.on('connection', async (socket) => {
    try {
      await onConnection(socket);
    } catch (err) {
      void logError({}, 'ERROR - socket onConnection', err);
    }
  });
  return io;
}

export default createSocket;
