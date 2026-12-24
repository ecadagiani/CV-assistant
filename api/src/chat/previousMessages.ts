import type { Types } from 'mongoose';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { PopulatedConversation } from '../models/conversation.ts';
import type { MessageDocument } from '../models/message/index.ts';

/** The exchanges before this message, oldest first, without those that showed nothing (a page opened again). */
export function getPreviousMessages(
  { messages }: Pick<PopulatedConversation, 'messages'>,
  message: { _id: Types.ObjectId },
): MessageDocument[] {
  return messages.filter(({ _id, responseId }) => !_id.equals(message._id) && responseId !== RESPONSE_ID.R_EMPTY);
}
