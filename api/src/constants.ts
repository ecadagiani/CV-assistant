import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE } from '@cv-assistant/contract/constants.ts';

export {
  INPUT_TYPE,
  isLanguage,
  RESPONSE_TYPE,
  SUPPORTED_LANGUAGES,
  USER_MESSAGE_TYPE,
} from '@cv-assistant/contract/constants.ts';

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
