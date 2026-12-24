import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE } from '@cv-assistant/contract/constants.ts';

export {
  INPUT_TYPE,
  isLanguage,
  RESPONSE_TYPE,
  SUPPORTED_LANGUAGES,
  USER_MESSAGE_TYPE,
} from '@cv-assistant/contract/constants.ts';

export const ERROR_CODES = {
  INVALID_EMAIL_ADDRESS_ERROR: 'InvalidEmailAddressError',
  INVALID_EMAIL_FORMAT_ERROR: 'InvalidEmailFormatError',
  TOO_MANY_EMAILS_SENDED_AT_TIME: 'TooManyEmailsSendedAtTime',
  TOO_MANY_SIMPLE_CONTACT_BY_USER: 'TooManySimpleContactByUser',
} as const;

export const MODEL_SIZE = {
  LARGE: 'LARGE',
  SLIM: 'SLIM',
} as const;
export type ModelSize = (typeof MODEL_SIZE)[keyof typeof MODEL_SIZE];

export const INPUTS = {
  CONTACT_SIMPLE: (
    {
      body,
      email,
      name,
    }: {
      body?: string | undefined;
      email?: string | undefined;
      name?: string | undefined;
    },
    refusedField?: 'email',
  ): ChatInput => ({
    data: { body, email, name },
    ...(refusedField && { refusedField }),
    type: INPUT_TYPE.CONTACT_SIMPLE,
  }),
  DEFAULT: (): ChatInput => ({
    data: {},
    type: INPUT_TYPE.DEFAULT,
  }),
};
