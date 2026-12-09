import _ from 'lodash';
import { Resolver } from 'node:dns/promises';
import { serializeError } from 'serialize-error';
import { z } from 'zod';

import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { USER_MESSAGE_TYPE } from '../../../constants.ts';
import { InvalidEmailAddressError, InvalidEmailFormatError } from '../../../utils/errors/index.ts';

const emailFormat = z.email();
/** Gives up after about 4 seconds, where the default waits more than 20 for a DNS server that does not answer. */
const dns = new Resolver({ timeout: 1000, tries: 2 });

/**
 * Whether the domain of the address declares a mail server. A DNS failure counts as none, and so does the
 * "null MX" of a domain that accepts no email: one record with an empty exchange (RFC 7505).
 */
async function hasMailServer(email: string): Promise<boolean> {
  try {
    const servers = await dns.resolveMx(email.slice(email.lastIndexOf('@') + 1));
    return servers.some((server) => server.exchange !== '');
  } catch {
    return false;
  }
}

/** @throws When the email of a contact message is not one an email can be sent to. */
const checkUserMessage = async (userMessage: ChatMessage['userMessage']): Promise<void> => {
  const { content, type } = userMessage;

  switch (type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND: {
      if (!content) throw new TypeError('The contact message has no content');
      // validateUserMessage has escaped the address: an apostrophe reads `&#39;`, which is not an address
      const email = _.unescape(content.email ?? '');
      if (!emailFormat.safeParse(email).success) {
        throw new InvalidEmailFormatError();
      }
      if (!(await hasMailServer(email))) {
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
