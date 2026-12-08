import type { ReplyLimitRejection } from '../../../infra/rateLimiters/index.ts';
import type { ChatMiddleware } from '../../types.ts';

import { INPUT_TYPE } from '../../../constants.ts';
import { formatErrorResponseToFront } from '../../../controllers/formatController/index.ts';
import rateLimiters from '../../../infra/rateLimiters/index.ts';

export const rateLimitSocketMiddleware: ChatMiddleware<unknown> =
  (socket, conversation) => (next) => async (message) => {
    // rate limit of X ...argss per seconds per user
    try {
      await rateLimiters.replyPerUser.consume(conversation.user);
    } catch (rateLimiterReplyError) {
      if (rateLimiterReplyError instanceof Error) {
        throw rateLimiterReplyError;
        // what is not an Error is the rejection of the rate limiter
      } else if ((rateLimiterReplyError as ReplyLimitRejection).isFirstBlock) {
        // if is the first block, send RateLimiterMessage, if not just block and return
        socket.sendResponses(
          formatErrorResponseToFront({
            buttons: [],
            input: { data: {}, type: INPUT_TYPE.DEFAULT },
            language: conversation.language,
            text: 'message:send_userMessage_limit_error',
          }),
        );
      }
      return;
    }
    await next(message);
  };

export const rateLimiteOneReplyAtTimeMiddleware: ChatMiddleware<unknown> =
  (_socket, conversation) => (next) => async (message) => {
    try {
      await rateLimiters.oneReplyAtTimePerUser.consume(conversation.user);
      await next(message);
      await rateLimiters.oneReplyAtTimePerUser.reward(conversation.user);
    } catch {
      /* empty */
    }
  };
