import type { MessageDocument } from '../../../models/message/index.ts';
import type { ChatMessage, ChatMiddleware } from '../../types.ts';
import type { CleanedUserMessage } from '../validateUserMessage/index.ts';

import Message from '../../../models/message/index.ts';
import { addMessage } from '../../addMessage/index.ts';

/** Turns the validated payload of `send_userMessage` into the message the rest of the chain fills. */
const createMessageMiddleware: ChatMiddleware<CleanedUserMessage, ChatMessage> =
  (_socket, conversation) => (next) => async (userMessage) => {
    await conversation.populateAll();

    let messageLanguage = conversation.language;
    if (userMessage.language && ['en', 'fr'].includes(userMessage.language)) {
      messageLanguage = userMessage.language;
      conversation.language = userMessage.language;
      await conversation.save();
    }
    const message = await Message.create({
      conversation: conversation._id,
      language: messageLanguage,
      // its type is any string here: the enum of the schema refuses an unknown one when the message is saved
      userMessage: userMessage as NonNullable<MessageDocument['userMessage']>,
    });
    addMessage(conversation, message);
    await conversation.save();
    // created with its user message just above
    await next(message as ChatMessage);
  };

export default createMessageMiddleware;
