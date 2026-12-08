import type { Types } from 'mongoose';

import type { PopulatedConversation } from '../../models/conversation/index.ts';

/** Adds a message that was just created to its conversation, by its id. The conversation is not saved. */
export function addMessageId(conversation: PopulatedConversation, messageId: Types.ObjectId): void {
  // Mongoose takes an id in a loaded array of documents; the type of the array only knows the documents
  (conversation.messages as unknown as Types.ObjectId[]).push(messageId);
}
