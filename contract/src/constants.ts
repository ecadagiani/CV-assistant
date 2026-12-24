/**
 * Values shared by the API and the client. The files of this folder import nothing but each other:
 * the client bundles them as they are.
 */

/** The languages of the site, in the order of the page: the answers of the API and the texts of the page exist in each. */
export const SUPPORTED_LANGUAGES = ['fr', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const isLanguage = (code: unknown): code is Language =>
  SUPPORTED_LANGUAGES.some((language) => language === code);

export const RESPONSE_TYPE = {
  EVENT: 'EVENT',
  FILE: 'FILE',
  IMAGE: 'IMAGE',
  LLM_RESPONSE: 'LLM_RESPONSE',
  RESTART: 'RESTART',
  SKILLS: 'SKILLS',
  TEXT_RESPONSE: 'TEXT_RESPONSE',
  /** Only in the stored conversations: no answer has this type any more. */
  TEXT_WITH_IMAGE: 'TEXT_WITH_IMAGE',
  TIMELINE: 'TIMELINE',
  USER_MESSAGE: 'USER_MESSAGE',
} as const;
export type ResponseType = (typeof RESPONSE_TYPE)[keyof typeof RESPONSE_TYPE];

export const INPUT_TYPE = {
  CONTACT_SIMPLE: 'CONTACT_SIMPLE',
  DEFAULT: 'DEFAULT',
} as const;
export type InputType = (typeof INPUT_TYPE)[keyof typeof INPUT_TYPE];

export const USER_MESSAGE_TYPE = {
  CONTACT_SIMPLE_CANCEL: 'CONTACT_SIMPLE_CANCEL',
  CONTACT_SIMPLE_SEND: 'CONTACT_SIMPLE_SEND',
  DEFAULT: 'DEFAULT',
  /** Created by the server when the visitor connects: the client never sends it. */
  INITIATE: 'INITIATE',
} as const;
export type UserMessageType = (typeof USER_MESSAGE_TYPE)[keyof typeof USER_MESSAGE_TYPE];
