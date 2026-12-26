import type { PopulatedConversation } from '../models/conversation.ts';
import type { Message, MessageDocument } from '../models/message/index.ts';

import { MessageModel } from '../models/message/index.ts';

/**
 * Adds a message to a conversation, without saving either. Mongoose keeps a copy of the document it is given: this returns
 * that copy, so that the conversation holds whatever is written in the message later.
 */
export function addMessage(conversation: PopulatedConversation, fields: Partial<Message>): MessageDocument {
  const message = new MessageModel({ conversation: conversation._id, language: conversation.language, ...fields });
  // never push its id: that turns all the loaded messages back into ids
  conversation.messages.push(message);
  return conversation.messages.at(-1) ?? message;
}
