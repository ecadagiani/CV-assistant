import { serializeError } from 'serialize-error';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { formatErrorResponseToFront } from '../../../controllers/formatController/index.ts';
import Conversation from '../../../models/conversation/index.ts';
import Message from '../../../models/message/index.ts';
import { logError } from '../../../utils/logger/index.ts';

export const handleError = async (error, args, socket, conversation) => {
  if (error instanceof Error) {
    try {
      logError({ conversationId: conversation?._id, userId: conversation?.user?._id }, 'chatMiddleware error', error, {
        args,
      });
      const errorResponse = formatErrorResponseToFront({
        language: conversation?.language,
      });
      socket.sendResponses(errorResponse);

      if (args && args.length > 0 && args[0] instanceof Message) {
        // if message exists in args (created before)
        // try to save the error in the message
        try {
          const message = args[0];
          message.error = serializeError(error);
          message.responses = errorResponse.responses.map((response) => ({
            content: response.content,
            type: response.type,
          }));
          message.responseId = RESPONSE_ID.R_ERROR;
          message.input = errorResponse.input;
          message.buttons = errorResponse.buttons;
          await message.save();
        } catch (saveMessageError) {
          logError(
            { conversationId: conversation?._id, userId: conversation?.user?._id },
            'chatMiddleware error on saveMessageError',
            saveMessageError,
          );
        }
      } else if (conversation && conversation instanceof Conversation) {
        // if message does not exist in args (not created yet)
        // try to save the error in the conversation
        try {
          const message = new Message({
            conversation: conversation._id,
            error: serializeError(error),
            input: errorResponse.input,
            language: conversation?.language,
            repliedAt: new Date(),
            responseId: RESPONSE_ID.R_ERROR,
            responses: errorResponse.responses.map((response) => ({
              content: response.content,
              type: response.type,
            })),
          });
          await message.save();
          conversation.messages.push(message._id);
          await conversation.save();
        } catch (saveConversationError) {
          logError(
            { conversationId: conversation?._id, userId: conversation?.user?._id },
            'chatMiddleware error on saveConversationError',
            saveConversationError,
          );
        }
      }
    } catch (e) {
      logError({}, 'chatMiddleware error inside errorChatMiddleware', e);
    }
  }
};

const errorChatMiddleware = (socket, conversation) => (next) => async (error, args) => {
  try {
    await conversation.save();
  } catch (e) {
    logError(
      { conversationId: conversation?._id, userId: conversation?.user?._id },
      'chatMiddleware error inside errorChatMiddleware, for conversation.save()',
      e,
    );
  }

  await handleError(error, args, socket, conversation);
};

export default errorChatMiddleware;
