import { verifyEmail } from '@devmehq/email-validator-js';
import { serializeError } from 'serialize-error';

import { USER_MESSAGE_TYPE } from '../../../constants.ts';
import { InvalidEmailAddressError, InvalidEmailFormatError } from '../../../utils/errors/index.ts';

const checkUserMessage = async (conversation, userMessage) => {
  const { content, type } = userMessage;

  switch (type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND: {
      const { email } = content;
      const { validFormat, validMx, validSmtp } = await verifyEmail({
        emailAddress: email,
        timeout: 500,
        verifyMx: true,
        verifySmtp: true,
      });
      if (validFormat === false) {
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

const checkUserMessageMiddleware = (socket, conversation) => (next) => async (message) => {
  // check user message
  try {
    // check user message, and throw error if invalid
    await checkUserMessage(conversation, message.userMessage);
  } catch (err) {
    // if error in checkUserMessage, findIntent
    message.error = serializeError(err);
    await message.save();
  }

  await next(message);
};
export default checkUserMessageMiddleware;
