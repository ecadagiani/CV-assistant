import type { PopulatedConversation } from '../models/conversation.ts';
import type { ChatMessage } from './types.ts';

import { isLanguage } from '../constants.ts';
import { addMessage } from './addMessage.ts';

/** Stores what the visitor sent in a new message, which the chain then completes with its answer. */
export async function createMessage(
  conversation: PopulatedConversation,
  userMessage: ChatMessage['userMessage'],
): Promise<ChatMessage> {
  // the visitor may have changed the language of the page since their last message
  if (isLanguage(userMessage.language)) conversation.language = userMessage.language;

  const message = addMessage(conversation, { userMessage });
  await message.save();
  await conversation.save();
  return message as ChatMessage; // it has a user message: the one just added
}
