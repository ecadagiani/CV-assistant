import type { ChatMessage, Visitor } from './types.ts';

import { isCountryBanned, isIpBanned } from '../controllers/banController.ts';
import { formatErrorResponseToFront } from '../controllers/responsesController/sentResponses.ts';
import { rateLimiters } from '../infra/rateLimiters.ts';
import { logInfo } from '../utils/logger.ts';
import { answerWithError } from './answerWithError.ts';
import { REPLY_CHAIN } from './chains.ts';
import { createMessage } from './createMessage.ts';
import { logContextOf } from './logContext.ts';
import { runChain } from './runChain.ts';
import { refreshConversation } from './storedConversation.ts';
import { parseUserMessage } from './userMessage.ts';

/** Answers a message, unless the visitor sends too many or is banned. It never rejects: a failure is answered too. */
export async function replyToVisitor(visitor: Visitor, payload: unknown): Promise<void> {
  let message: ChatMessage | undefined;
  try {
    const userId = String(visitor.conversation.user._id);
    const permission = await rateLimiters.messagePerUser.request(userId);
    if (!permission.isAllowed) {
      // the messages that follow during the block are ignored
      if (permission.isFirstRefusal) sendLimitWarning(visitor);
      return;
    }
    if (await isBanned(visitor)) {
      logInfo(logContextOf(visitor.conversation), 'Message of a banned visitor ignored');
      return;
    }
    await withReplyLock(userId, async () => {
      visitor.conversation = await refreshConversation(visitor.conversation);
      message = await createMessage(visitor.conversation, await parseUserMessage(payload));
      await runChain(REPLY_CHAIN, { ...visitor, message });
    });
  } catch (error) {
    await answerWithError(error, { ...visitor, message });
  }
}

function sendLimitWarning({ conversation: { language }, socket }: Visitor): void {
  socket.sendResponses(
    formatErrorResponseToFront({ buttons: [], language, text: 'message:send_userMessage_limit_error' }),
  );
}

/** A ban targets an IP, the current one or the one that started the conversation, or a country. */
async function isBanned({ conversation: { ip }, socket }: Visitor): Promise<boolean> {
  const bans = await Promise.all([
    isIpBanned(socket.handshake.address),
    isIpBanned(ip?.address),
    isCountryBanned(ip?.country),
  ]);
  return bans.includes(true);
}

/** Prepares one answer at a time for a user: the messages sent in the meantime are ignored. */
async function withReplyLock(userId: string, answer: () => Promise<void>): Promise<void> {
  const { isAllowed } = await rateLimiters.replyPerUser.request(userId);
  if (!isAllowed) {
    logInfo({ userId }, 'Message ignored: the one before is not answered yet');
    return;
  }
  try {
    await answer();
  } finally {
    await rateLimiters.replyPerUser.giveBack(userId);
  }
}
