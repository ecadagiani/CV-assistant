export const RESPONSE_TYPE = {
  EVENT: 'EVENT',
  FILE: 'FILE',
  IMAGE: 'IMAGE',
  LLM_RESPONSE: 'LLM_RESPONSE',
  RESTART: 'RESTART',
  SKILLS: 'SKILLS',
  TEXT_RESPONSE: 'TEXT_RESPONSE',
  TEXT_WITH_IMAGE: 'TEXT_WITH_IMAGE',
  TIMELINE: 'TIMELINE',
  USER_MESSAGE: 'USER_MESSAGE',
};

export const INPUT_TYPE = {
  CONTACT_SIMPLE: 'CONTACT_SIMPLE',
  DEFAULT: 'DEFAULT',
};

export const USER_MESSAGE_TYPE = {
  CONTACT_SIMPLE_CANCEL: 'CONTACT_SIMPLE_CANCEL',
  CONTACT_SIMPLE_SEND: 'CONTACT_SIMPLE_SEND',
  DEFAULT: 'DEFAULT',
  INITIATE: 'INITIATE', // when user connect to socket
};

export const ERROR_CODES = {
  INVALID_EMAIL_ADDRESS_ERROR: 'InvalidEmailAddressError',
  INVALID_EMAIL_FORMAT_ERROR: 'InvalidEmailFormatError',
  TOO_MANY_EMAILS_SENDED_AT_TIME: 'TooManyEmailsSendedAtTime',
  TOO_MANY_SIMPLE_CONTACT_BY_USER: 'TooManySimpleContactByUser',
};

export const MODEL_SIZE = {
  LARGE: 'LARGE',
  SLIM: 'SLIM',
};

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
}; /* eslint-enable perfectionist/sort-objects */

export const INPUTS = {
  CONTACT_SIMPLE: ({ body, email, name }) => ({
    data: { body, email, name },
    type: INPUT_TYPE.CONTACT_SIMPLE,
  }),
  DEFAULT: () => ({
    data: {},
    type: INPUT_TYPE.DEFAULT,
  }),
};
