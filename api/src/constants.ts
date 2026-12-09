import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { INPUT_TYPE } from '@cv-assistant/contract/constants.ts';

export { INPUT_TYPE, RESPONSE_TYPE, USER_MESSAGE_TYPE } from '@cv-assistant/contract/constants.ts';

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

// Ordered from the strongest to the weakest proficiency
/* eslint-disable perfectionist/sort-objects */
export const TECH_PROFICIENCY = {
  MASTER: 'MASTER', // I'm an expert
  FAMILIAR_INTERESTED: 'FAMILIAR_INTERESTED', // I know and i'm interested
  FAMILIAR_LOW_INTEREST: 'FAMILIAR_LOW_INTEREST', // I know, but i'm not interested, but i can help with small things
  FAMILIAR_UNINTERESTED: 'FAMILIAR_UNINTERESTED', // I know, but i'm not interested
  UNFAMILIAR_INTERESTED: 'UNFAMILIAR_INTERESTED', // I'm not familiar, but i'm interested, i can learn
  UNFAMILIAR_COMPLEX_INTERESTED: 'UNFAMILIAR_COMPLEX_INTERESTED', // I'm not familiar and it seems complex, but i'm interested, i can learn, but i can't make a big project with it now
  UNFAMILIAR_UNINTERESTED: 'UNFAMILIAR_UNINTERESTED', // I'm not familiar, and i'm not interested
} as const; /* eslint-enable perfectionist/sort-objects */

export const INPUTS = {
  CONTACT_SIMPLE: ({
    body,
    email,
    name,
  }: {
    body?: string | undefined;
    email?: string | undefined;
    name?: string | undefined;
  }): ChatInput => ({
    data: { body, email, name },
    type: INPUT_TYPE.CONTACT_SIMPLE,
  }),
  DEFAULT: (): ChatInput => ({
    data: {},
    type: INPUT_TYPE.DEFAULT,
  }),
};
