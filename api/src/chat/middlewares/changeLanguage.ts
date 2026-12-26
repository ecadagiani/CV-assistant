import type { Language } from '@cv-assistant/contract/constants.ts';
import type { LanguageSource } from '@cv-assistant/contract/payloads.ts';

import type { ChatMessage, ChatMiddleware } from '../types.ts';

import { isLanguage } from '../../constants.ts';
import { findRequestedLanguage } from '../visitorRequest.ts';

/** Follows the visitor who changes language, for this answer and the next ones. */
export const changeLanguage: ChatMiddleware = async ({ conversation, message }, next) => {
  const change = findLanguageChange(message);
  if (change) {
    Object.assign(message, change);
    conversation.language = change.language;
    await Promise.all([message.save(), conversation.save()]);
  }
  await next();
};

/** The language that the visitor asks for, or else the one they write in when it is not the one of the page. */
export function findLanguageChange(
  message: ChatMessage,
): { language: Language; languageSource: LanguageSource } | undefined {
  const requested = findRequestedLanguage(message);
  if (isLanguage(requested)) return { language: requested, languageSource: 'request' };
  if (!message.isDifferentLanguage) return undefined;

  // a visitor who writes in a language that the site does not speak is answered in English
  const spoken = isLanguage(message.detectedLanguage) ? message.detectedLanguage : 'en';
  return spoken === message.language ? undefined : { language: spoken, languageSource: 'detection' };
}
