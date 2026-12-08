import { verifyEmail } from '@devmehq/email-validator-js';
import { serializeError } from 'serialize-error';

import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { USER_MESSAGE_TYPE } from '../../../constants.ts';
import { InvalidEmailAddressError, InvalidEmailFormatError } from '../../../utils/errors/index.ts';

/** @throws When the email of a contact message is not one an email can be sent to. */
const checkUserMessage = async (userMessage: ChatMessage['userMessage']): Promise<void> => {
  const { content, type } = userMessage;

  switch (type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND: {
      if (!content) throw new TypeError('The contact message has no content');
      const { email } = content;
      const { validFormat, validMx, validSmtp } = await verifyEmail({
        emailAddress: email ?? '',
        timeout: 500,
        verifyMx: true,
        verifySmtp: true,
      });
      if (!validFormat) {
        throw new InvalidEmailFormatError();
      }
      if (validSmtp === false || validMx === false) {
        throw new InvalidEmailAddressError();
      }
      break;
    }
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
    case USER_MESSAGE_TYPE.DEFAULT:
    case USER_MESSAGE_TYPE.INITIATE:
    default:
      break;
  }
};

const checkUserMessageMiddleware: ChatMiddleware = () => (next) => async (message) => {
  // check user message
  try {
    // check user message, and throw error if invalid
    await checkUserMessage(message.userMessage);
  } catch (err) {
    // if error in checkUserMessage, findIntent
    message.error = serializeError(err);
    await message.save();
  }

  await next(message);
};
export default checkUserMessageMiddleware;
