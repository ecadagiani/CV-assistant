import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { SUPPORTED_LANGUAGES } from '../../../config/index.ts';
import { USER_MESSAGE_TYPE } from '../../../constants.ts';
import Message from '../../../models/message/index.ts';
import { addMessage } from '../../addMessage/index.ts';

/** What the middleware reads of the payload of `send_init`: unchecked. */
type InitPayload = { incognitoMode?: unknown; language?: unknown } | null | undefined;

/** Starts the init chain with a message of type INITIATE, from the payload of `send_init`. */
const createInitMessageMiddleware: ChatMiddleware<unknown, ChatMessage> =
  (_socket, conversation) => (next) => async (args) => {
    const { incognitoMode, language } = (args as InitPayload) ?? {};
    if (incognitoMode) {
      // if incognito mode, do not create initial message and stop middleware chain
      return;
    }

    // the visitor can have changed the language of the page since the conversation started
    conversation.language = SUPPORTED_LANGUAGES.find((supported) => supported === language) ?? conversation.language;

    const message = await Message.create({
      conversation: conversation._id,
      language: conversation.language,
      userMessage: {
        type: USER_MESSAGE_TYPE.INITIATE,
      },
    });
    addMessage(conversation, message);
    await conversation.save();
    // created with its user message just above
    await next(message as ChatMessage);
  };
export default createInitMessageMiddleware;
