import type { PopulatedConversation } from '../../models/conversation/index.ts';
import type { MessageDocument } from '../../models/message/index.ts';

/**
 * Adds a message that was just created to its conversation. The conversation is not saved.
 * The document is pushed, not its id: an id pushed into a loaded array of documents turns the
 * whole array back into ids (since Mongoose 8.7), and the chain then reads messages without fields.
 */
export function addMessage(conversation: PopulatedConversation, message: MessageDocument): void {
  conversation.messages.push(message);
}
