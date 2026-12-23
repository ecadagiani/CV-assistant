import type { Language } from '@cv-assistant/contract/constants.ts';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';

import type { ChatMessage, ChatMiddleware } from '../../types.ts';

import { SUPPORTED_LANGUAGES } from '../../../constants.ts';
import { getEntityValue } from '../../../controllers/nluController/index.ts';

/** The language that the visitor asks for in the chat, if the site speaks it. Without a name, it is the other one. */
function findRequested({ intent, language, parameters, userMessage }: ChatMessage): Language | undefined {
  if (intent?.displayName !== INTENTS.Q_CHANGE_LANGUAGE && userMessage.content?.payload !== PAYLOADS.CHANGE_LANGUAGE) {
    return undefined;
  }
  const name = (getEntityValue(parameters, 'language') ?? getEntityValue(parameters, 'language2'))?.toLowerCase();
  if (!name) return language === 'fr' ? 'en' : 'fr';
  if (['francais', 'french'].includes(name)) return 'fr';
  if (['anglais', 'english'].includes(name)) return 'en';
  return undefined;
}

/** The language that the visitor writes in, when it is not the one of the page: English for one that the site lacks. */
function findDetected({ detectedLanguage, isDifferentLanguage, language }: ChatMessage): Language | undefined {
  if (!detectedLanguage || !isDifferentLanguage) return undefined;
  const answered = SUPPORTED_LANGUAGES.find((supported) => supported === detectedLanguage) ?? 'en';
  return answered === language ? undefined : answered;
}

/** Answers in the language that the visitor asks for, or else in the one that they write in, and tells which it is. */
const changeLanguageMiddleware: ChatMiddleware = (_socket, conversation) => (next) => async (message) => {
  const requested = findRequested(message);
  const newLanguage = requested ?? findDetected(message);

  if (newLanguage) {
    message.language = newLanguage;
    message.languageSource = requested ? 'request' : 'detection';
    conversation.language = newLanguage;
    await Promise.all([message.save(), conversation.save()]);
  }
  await next(message);
};

export default changeLanguageMiddleware;
