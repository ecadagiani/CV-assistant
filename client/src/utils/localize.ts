import type { Language } from '@cv-assistant/contract/constants.ts';
import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

/** Gives a text of the server in the language of the page, when it comes in every language. */
export const localize = (text: LocalizedText, language: Language): string =>
  typeof text === 'string' ? text : text[language];
