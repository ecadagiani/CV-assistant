import type { ChatMiddleware } from '../types.ts';

import { formatModelMessageToFront } from '../../controllers/responsesController/sentResponses.ts';
import { logInfo } from '../../utils/logger.ts';
import { logContextOf } from '../logContext.ts';

/** Sends the complete answer, then stores it. */
export const sendResponse: ChatMiddleware = async ({ conversation, message, socket }, next) => {
  // an answer of the LLM replied when its text started
  message.repliedAt ??= new Date();
  socket.sendResponses(formatModelMessageToFront(message, conversation));
  logInfo(logContextOf(conversation), 'Answer sent', {
    durationMs: message.repliedAt.getTime() - message.createdAt.getTime(),
    messageId: String(message._id),
    questionId: message.questionId,
    responseId: message.responseId,
  });
  await message.save();
  await next();
};
