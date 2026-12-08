import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { USER_MESSAGE_TYPE } from '../../../constants.ts';
import Message from '../../../models/message/index.ts';
import { addMessageId } from '../../addMessageId/index.ts';

/** Starts the init chain with a message of type INITIATE, from the payload of `send_init`. */
const createInitMessageMiddleware: ChatMiddleware<unknown, ChatMessage> =
  (_socket, conversation) => (next) => async (args) => {
    // unchecked payload of the visitor
    if ((args as { incognitoMode?: unknown } | null | undefined)?.incognitoMode) {
      // if incognito mode, do not create initial message and stop middleware chain
      return;
    }

    const message = await Message.create({
      conversation: conversation._id,
      language: conversation.language,
      userMessage: {
        type: USER_MESSAGE_TYPE.INITIATE,
      },
    });
    addMessageId(conversation, message._id);
    await conversation.save();
    // created with its user message just above
    await next(message as ChatMessage);
  };
export default createInitMessageMiddleware;
