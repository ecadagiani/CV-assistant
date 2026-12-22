import type { Types } from 'mongoose';

import { serializeError } from 'serialize-error';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { PopulatedConversation } from '../../../models/conversation/index.ts';
import type { StoredButton } from '../../../models/message/index.ts';
import type { ChatErrorMiddleware, ChatSocket } from '../../types.ts';

import { formatErrorResponseToFront } from '../../../controllers/formatController/index.ts';
import Conversation from '../../../models/conversation/index.ts';
import Message from '../../../models/message/index.ts';
import { logError } from '../../../utils/logger/index.ts';
import { addMessage } from '../../addMessage/index.ts';

/** The ids for the logs. The handler must not throw, even on a conversation whose user is gone. */
function logContext(conversation: PopulatedConversation): {
  conversationId: Types.ObjectId;
  userId: Types.ObjectId | undefined;
} {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- see above
  return { conversationId: conversation._id, userId: conversation.user?._id };
}

/**
 * Answers the visitor with the error response and saves the error: in the message that was being answered
 * when there is one, otherwise in a new message of the conversation. Does nothing for a thrown value that is
 * not an Error.
 *
 * @param options.completesResponseId - The streamed response, still blank, that the error response replaces.
 */
export const handleError = async (
  error: unknown,
  args: undefined | unknown[],
  socket: ChatSocket,
  conversation: PopulatedConversation,
  { completesResponseId }: { completesResponseId?: string | undefined } = {},
): Promise<void> => {
  if (error instanceof Error) {
    try {
      void logError(logContext(conversation), 'chatMiddleware error', error, {
        args,
      });
      const errorResponse = formatErrorResponseToFront({
        completesResponseId,
        language: conversation.language,
      });
      socket.sendResponses(errorResponse);

      if (args && args.length > 0 && args[0] instanceof Message) {
        // if message exists in args (created before)
        // try to save the error in the message
        try {
          const message = args[0];
          message.error = serializeError(error);
          message.responses = errorResponse.responses.map((response) => ({
            content: 'content' in response ? response.content : undefined,
            type: response.type,
          }));
          message.responseId = RESPONSE_ID.R_ERROR;
          message.input = errorResponse.input;
          // the buttons of the error response have their text in both languages
          message.buttons = (errorResponse.buttons ?? []) as StoredButton[];
          await message.save();
        } catch (saveMessageError) {
          void logError(logContext(conversation), 'chatMiddleware error on saveMessageError', saveMessageError);
        }
      } else if (conversation instanceof Conversation) {
        // if message does not exist in args (not created yet)
        // try to save the error in the conversation
        try {
          const message = new Message({
            conversation: conversation._id,
            error: serializeError(error),
            input: errorResponse.input,
            language: conversation.language,
            repliedAt: new Date(),
            responseId: RESPONSE_ID.R_ERROR,
            responses: errorResponse.responses.map((response) => ({
              content: 'content' in response ? response.content : undefined,
              type: response.type,
            })),
          });
          await message.save();
          addMessage(conversation, message);
          await conversation.save();
        } catch (saveConversationError) {
          void logError(
            logContext(conversation),
            'chatMiddleware error on saveConversationError',
            saveConversationError,
          );
        }
      }
    } catch (e) {
      void logError({}, 'chatMiddleware error inside errorChatMiddleware', e);
    }
  }
};

const errorChatMiddleware: ChatErrorMiddleware = (socket, conversation) => () => async (error, args) => {
  try {
    await conversation.save();
  } catch (e) {
    void logError(
      logContext(conversation),
      'chatMiddleware error inside errorChatMiddleware, for conversation.save()',
      e,
    );
  }

  await handleError(error, args, socket, conversation);
};

export default errorChatMiddleware;
