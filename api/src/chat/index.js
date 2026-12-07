import { Server } from 'socket.io';

import rateLimiters from '../infra/rateLimiters/index.js';
import Conversation from '../models/conversation/index.js';
import User from '../models/user/index.js';
import { logError, logInfo } from '../utils/logger/index.js';
import changeLanguageMiddleware from './middlewares/changeLanguage/index.js';
import checkBanIpSocketMiddleware from './middlewares/checkBanIp/index.js';
import checkUserMessageMiddleware from './middlewares/checkUserMessage/index.js';
import createInitMessageMiddleware from './middlewares/createInitMessage/index.js';
import createMessageMiddleware from './middlewares/createMessage/index.js';
import errorChatMiddleware from './middlewares/errorChat/index.js';
import execActionsMiddleware from './middlewares/execActions/index.js';
import findButtonsMiddleware from './middlewares/findButtons/index.js';
import findInputMiddleware from './middlewares/findInput/index.js';
import findIntentMiddleware from './middlewares/findIntent/index.js';
import findTextResponsesMiddleware from './middlewares/findTextResponses/index.js';
import llmResponseMiddleware from './middlewares/llmResponse/index.js';
import populateConversationMiddleware from './middlewares/populateConversation/index.js';
import { rateLimiteOneReplyAtTimeMiddleware, rateLimitSocketMiddleware } from './middlewares/rateLimiters/index.js';
import sendResponseMiddleware from './middlewares/sendResponse/index.js';
import setInitBooleanMiddleware from './middlewares/setInitBoolean/index.js';
import setQuestionIdMiddleware from './middlewares/setQuestionId/index.js';
import setResponseIdMiddleware from './middlewares/setResponseId/index.js';
import validateUserMessageMiddleware from './middlewares/validateUserMessage/index.js';
import waitingMessageMiddleware from './middlewares/waitingMessage/index.js';
import ChatMiddlewareSystem from './middlewareSystem/index.js';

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
