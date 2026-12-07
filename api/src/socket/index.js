import { Server } from 'socket.io';

import changeLanguageMiddleware from '../chatMiddlewares/changeLanguage/index.js';
import checkBanIpSocketMiddleware from '../chatMiddlewares/checkBanIp/index.js';
import checkUserMessageMiddleware from '../chatMiddlewares/checkUserMessage/index.js';
import createInitMessageMiddleware from '../chatMiddlewares/createInitMessage/index.js';
import createMessageMiddleware from '../chatMiddlewares/createMessage/index.js';
import errorChatMiddleware from '../chatMiddlewares/errorChat/index.js';
import execActionsMiddleware from '../chatMiddlewares/execActions/index.js';
import findButtonsMiddleware from '../chatMiddlewares/findButtons/index.js';
import findInputMiddleware from '../chatMiddlewares/findInput/index.js';
import findIntentMiddleware from '../chatMiddlewares/findIntent/index.js';
import findTextResponsesMiddleware from '../chatMiddlewares/findTextResponses/index.js';
import llmResponseMiddleware from '../chatMiddlewares/llmResponse/index.js';
import populateConversationMiddleware from '../chatMiddlewares/populateConversation/index.js';
import {
  rateLimiteOneReplyAtTimeMiddleware,
  rateLimitSocketMiddleware,
} from '../chatMiddlewares/rateLimiters/index.js';
import sendResponseMiddleware from '../chatMiddlewares/sendResponse/index.js';
import setInitBooleanMiddleware from '../chatMiddlewares/setInitBoolean/index.js';
import setQuestionIdMiddleware from '../chatMiddlewares/setQuestionId/index.js';
import setResponseIdMiddleware from '../chatMiddlewares/setResponseId/index.js';
import validateUserMessageMiddleware from '../chatMiddlewares/validateUserMessage/index.js';
import waitingMessageMiddleware from '../chatMiddlewares/waitingMessage/index.js';
import Conversation from '../models/conversation/index.js';
import User from '../models/user/index.js';
import rateLimiters from '../rateLimiters/index.js';
import ChatMiddlewareSystem from '../utils/chatMiddlewareSystem/index.js';
import { logError, logInfo } from '../utils/logger/index.js';

async function onConnection(socket) {
  logInfo({ userId: socket.handshake?.auth?.userId }, 'try to connect');
  // rate limit of X connections per second per ip
  try {
    await rateLimiters.socketConnectionPerIp.consume(socket);
  } catch (err) {
    if (err instanceof Error) {
      logError(
        { userId: socket.handshake?.auth?.userId },
        `on consume socketConnectionPerIp rateLimiter ip[${socket.handshake.address}]`,
        err,
      );
    } else {
      socket.emit('blocked', { 'retry-ms': err.msBeforeNext });
    }
    socket.disconnect();
    return;
  }

  // validate userId and conversationId
  const userId = socket.handshake?.auth?.userId;
  const conversationId = socket.handshake?.auth?.conversationId;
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

  logInfo({ conversationId, userId }, 'connected');

  socket.sendResponses = async (serverResponses) => {
    await socket.emit('send_responses', serverResponses);
  };

  socket.sendStream = async (messageId, content, isDone) => {
    await socket.emit('send_stream', { content, isDone, messageId });
  };

  // INIT MIDDLEWARES
  const chatMiddlewareInitInstance = new ChatMiddlewareSystem(socket, conversation);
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
  const chatMiddlewareReplyInstance = new ChatMiddlewareSystem(socket, conversation);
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
    logInfo({ conversationId: arg.conversationId, userId }, 'send_init');
    const newConversation = await Conversation.findByIdWithPopulate(arg.conversationId);
    if (!newConversation) {
      logError({ conversationId: arg.conversationId, userId }, 'send_init - conversation not found');
      socket.disconnect();
      return;
    }
    chatMiddlewareInitInstance.setConversation(newConversation);
    chatMiddlewareReplyInstance.setConversation(newConversation);
    await chatMiddlewareInitInstance.execute(arg);
  });

  socket.on('send_userMessage', async (arg) => {
    logInfo({ conversationId: chatMiddlewareReplyInstance.conversation._id, userId }, 'send_userMessage', arg);
    chatMiddlewareReplyInstance.execute(arg);
  });

  // deepcode ignore NoEffectExpression: because it is a socket event
  socket.emit('ready', { conversationId, userId });
}

function createSocket(server) {
  const io = new Server(server, {
    cors: {
      methods: ['GET', 'POST'],
      origin: process.env.FRONT_URL,
    },
  });
  io.on('connection', async (socket) => {
    try {
      await onConnection(socket);
    } catch (err) {
      logError({}, 'ERROR - socket onConnection', err);
    }
  });
  return io;
}

export default createSocket;
