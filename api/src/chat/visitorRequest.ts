/**
 * What the visitor asks for. A button tells it by its payload, a typed text by its intent, which is missing when
 * Dialogflow failed.
 */
import type { Language } from '@cv-assistant/contract/constants.ts';

import _ from 'lodash';

import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';

import type { ResponseTriggers } from '../resourceShapes.ts';
import type { ChatMessage } from './types.ts';

import { getEntityValue } from '../controllers/nluController.ts';

const LANGUAGE_BY_NAME = new Map<string, Language>([
  ['anglais', 'en'],
  ['english', 'en'],
  ['francais', 'fr'],
  ['french', 'fr'],
]);

/** The site speaks two languages. */
export function getOtherLanguage(language: string | undefined): Language {
  return language === 'fr' ? 'en' : 'fr';
}

/** The language that the visitor wants: one of the site, or the name of another. Without a name, it is the other one. */
export function findRequestedLanguage({ intent, language, parameters, userMessage }: ChatMessage): string | undefined {
  const isRequest =
    intent?.displayName === INTENTS.Q_CHANGE_LANGUAGE || userMessage.content?.payload === PAYLOADS.CHANGE_LANGUAGE;
  if (!isRequest) return undefined;

  const name = getEntityValue(parameters, 'language')?.toLowerCase();
  return name ? (LANGUAGE_BY_NAME.get(name) ?? name) : getOtherLanguage(language);
}

/** The id of the question or of the answer that the message triggers. */
export function findTriggeredId(
  triggersById: Record<string, ResponseTriggers>,
  { intent, userMessage }: ChatMessage,
): string | undefined {
  const payload = userMessage.content?.payload;
  if (payload) return _.findKey(triggersById, ({ payloads }) => payloads?.includes(payload));
  const intentName = intent?.displayName;
  if (intentName) return _.findKey(triggersById, ({ intents }) => intents?.includes(intentName));
  return undefined;
}
