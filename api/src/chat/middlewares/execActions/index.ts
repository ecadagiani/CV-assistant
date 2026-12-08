import { serializeError } from 'serialize-error';

import type { ChatMiddleware } from '../../types.ts';

import { ERROR_CODES, USER_MESSAGE_TYPE } from '../../../constants.ts';
import { sendContactSimpleMail } from '../../../controllers/emailController/index.ts';
import rateLimiters from '../../../infra/rateLimiters/index.ts';
import { TooManySimpleContactByUser } from '../../../utils/errors/index.ts';

const execActionsMiddleware: ChatMiddleware = (_socket, conversation) => (next) => async (message) => {
  // trigger actions (ex: send email, etc.)
  try {
    const { error, userMessage } = message;
    if (userMessage.type === USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) {
      if (
        error?.name === ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR ||
        error?.name === ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR
      ) {
        await next(message);
        return;
      }

      try {
        // consume the rate for user, but if an error occurs, we will do not penalize the user
        await rateLimiters.simpleContactPerUser.consume(conversation.user);
        // send the email
        const { content } = userMessage;
        if (!content) throw new TypeError('The contact message has no content');
        await sendContactSimpleMail(conversation.user, content.email, content.name, content.body);
      } catch (err) {
        if (err instanceof Error) {
          // if an error occurs, we will do not penalize the user
          await rateLimiters.simpleContactPerUser.reward(conversation.user);
          throw err;
        }
        throw new TooManySimpleContactByUser();
      }
    }
  } catch (err) {
    message.error = serializeError(err);
    await message.save();
  }
  await next(message);
};

export default execActionsMiddleware;
