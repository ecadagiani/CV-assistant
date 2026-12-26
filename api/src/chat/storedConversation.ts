import type { Types } from 'mongoose';

import type { PopulatedConversation } from '../models/conversation.ts';

import { ConversationModel } from '../models/conversation.ts';

/** @throws {Error} When no conversation has this id. */
export async function loadConversation(id: string | Types.ObjectId): Promise<PopulatedConversation> {
  const conversation = await ConversationModel.findByIdWithPopulate(id);
  if (!conversation) throw new Error(`Unknown conversation: ${String(id)}`);
  return conversation;
}

/**
 * Gives the stored conversation when it holds answers that this one lacks, from another tab or a connection that dropped.
 * Otherwise keeps this one: the text of an answer still being written is only in memory.
 */
export async function refreshConversation(conversation: PopulatedConversation): Promise<PopulatedConversation> {
  const storedConversation = await loadConversation(conversation._id);
  return countAnswers(storedConversation) > countAnswers(conversation) ? storedConversation : conversation;
}

function countAnswers({ messages }: PopulatedConversation): number {
  return messages.filter(({ responseId }) => responseId !== undefined).length;
}
