import type { PopulatedConversation } from '../models/conversation.ts';
import type { LogContext } from '../utils/logger.ts';

/** Who a log line of the chat is about. */
export function logContextOf({ _id, user }: PopulatedConversation): LogContext {
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- a user deleted since leaves null here
  return { conversationId: _id, userId: user?._id };
}
