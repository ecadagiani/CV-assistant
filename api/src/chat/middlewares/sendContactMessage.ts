import { serializeError } from 'serialize-error';

import type { PopulatedConversation } from '../../models/conversation.ts';
import type { ChatMessage, ChatMiddleware } from '../types.ts';

import { USER_MESSAGE_TYPE } from '../../constants.ts';
import { checkEmailAddress } from '../../controllers/emailController/address.ts';
import { TooManyContactsError } from '../../controllers/emailController/errors.ts';
import { sendContactEmail } from '../../controllers/emailController/index.ts';
import { rateLimiters } from '../../infra/rateLimiters.ts';
import { logError } from '../../utils/logger.ts';
import { logContextOf } from '../logContext.ts';

/** Emails the contact form. A failure stays in the message, and the next steps tell the visitor about it. */
export const sendContactMessage: ChatMiddleware = async ({ conversation, message }, next) => {
  if (message.userMessage.type === USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) {
    try {
      await emailMessage(message, conversation.user);
    } catch (error) {
      logError(logContextOf(conversation), 'The contact message was not sent', error);
      message.error = serializeError(error);
      await message.save();
    }
  }
  await next();
};

async function emailMessage({ userMessage }: ChatMessage, user: PopulatedConversation['user']): Promise<void> {
  const userId = String(user._id);
  const { body = '', email = '', name = '' } = userMessage.content ?? {};
  await checkEmailAddress(email);

  const { isAllowed } = await rateLimiters.contactPerUser.request(userId);
  if (!isAllowed) throw new TooManyContactsError();
  try {
    await sendContactEmail({ body, email, name, userSecret: user.secret });
  } catch (error) {
    // nothing was sent: the visitor can try again at once
    await rateLimiters.contactPerUser.forget(userId);
    throw error;
  }
}
