import type { Language } from '@cv-assistant/contract/constants.ts';
import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

/** Reads a text of the server: one that comes in every language follows the language of the page. */
export const localize = (text: LocalizedText, language: Language): string =>
  typeof text === 'string' ? text : text[language];
