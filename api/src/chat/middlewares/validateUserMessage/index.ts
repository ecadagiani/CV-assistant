import type { ChatMiddleware } from '../../types.ts';

import { USER_MESSAGE_TYPE } from '../../../constants.ts';
import { getSetting, getSettings } from '../../../controllers/settingController/index.ts';

/**
 * The visitor message once cleaned: only the known fields, as trimmed and cut strings. The text stays as typed: what
 * writes it into HTML escapes it there.
 */
export type CleanedUserMessage = {
  content?: {
    body?: string | undefined;
    email?: string | undefined;
    name?: string | undefined;
    payload?: string | undefined;
    text?: string | undefined;
  };
  language: string;
  type: string;
};

/** The payload of `send_userMessage`: only its type is checked before the fields are cleaned. */
type RawUserMessage = {
  content?: {
    body?: unknown;
    email?: unknown;
    name?: unknown;
    payload?: unknown;
    text?: unknown;
  } | null;
  language?: unknown;
  type: string;
};

/** @throws {TypeError} When the text is neither a string nor undefined. */
const cleanString = (text: unknown = '', maxLength = 128): string => {
  if (typeof text !== 'string') throw new TypeError('A field of the user message is not a string');
  return text.trim().slice(0, maxLength);
};

const cleanUserMessage = async (userMessage: RawUserMessage): Promise<CleanedUserMessage> => {
  const { content, type } = userMessage;
  const language = cleanString(userMessage.language, 3);
  switch (type) {
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL:
    case USER_MESSAGE_TYPE.INITIATE:
      return { language, type };
    case USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND: {
      const { USER_CONTACT_BODY_MAX_LENGTH, USER_TEXT_MAX_LENGTH } = await getSettings(
        'USER_TEXT_MAX_LENGTH',
        'USER_CONTACT_BODY_MAX_LENGTH',
      );
      if (content === undefined || content === null) throw new TypeError('A contact message needs a content');
      return {
        content: {
          body: cleanString(content.body, USER_CONTACT_BODY_MAX_LENGTH),
          email: cleanString(content.email, USER_TEXT_MAX_LENGTH),
          name: cleanString(content.name, USER_TEXT_MAX_LENGTH),
        },
        language,
        type,
      };
    }
    case USER_MESSAGE_TYPE.DEFAULT: {
      const USER_TEXT_INTENT_MAX_LENGTH = await getSetting('USER_TEXT_INTENT_MAX_LENGTH');
      return {
        content: {
          payload: cleanString(content?.payload),
          text: cleanString(content?.text, USER_TEXT_INTENT_MAX_LENGTH),
        },
        language,
        type,
      };
    }
    default:
      return { language, type: cleanString(type) };
  }
};

const validateUserMessageMiddleware: ChatMiddleware<unknown, CleanedUserMessage> =
  () => (next) => async (userMessage) => {
    // validate send_userMessage argument
    if (typeof userMessage !== 'object') {
      throw new Error('send_userMessage argument is not an object');
    }
    // the argument of the socket event: an object or null, not validated yet
    const type = (userMessage as { type?: unknown } | null)?.type;
    // a name inherited from Object, such as `toString`, passes here: saving the message refuses it
    if (!type || typeof type !== 'string' || !(USER_MESSAGE_TYPE as Record<string, string | undefined>)[type]) {
      throw new Error('send_userMessage type is invalid');
    }

    // checked above: an object with a type
    const cleanedUserMessage = await cleanUserMessage(userMessage as RawUserMessage);
    await next(cleanedUserMessage);
  };

export default validateUserMessageMiddleware;
