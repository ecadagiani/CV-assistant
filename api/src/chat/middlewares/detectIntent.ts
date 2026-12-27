import { STATIC_INTENTS } from '#resources/constants/intents.ts';

import type { PopulatedConversation } from '../../models/conversation.ts';
import type { ChatContext, ChatMessage, ChatMiddleware } from '../types.ts';

import { isLanguage, USER_MESSAGE_TYPE } from '../../constants.ts';
import {
  detectDialogflowIntent,
  detectLanguageLocally,
  detectLanguageWithGoogle,
} from '../../controllers/nluController.ts';
import { getSetting } from '../../controllers/settingController/index.ts';
import { logError } from '../../utils/logger.ts';
import { withTimeout } from '../../utils/promise.ts';
import { logContextOf } from '../logContext.ts';
import { getOtherLanguage } from '../visitorRequest.ts';

type Understanding = Pick<
  ChatMessage,
  'detectedLanguage' | 'intent' | 'isDifferentLanguage' | 'isSupportedLanguage' | 'parameters'
>;

/** Finds what a text asks for, and the language it is written in. A button and a form need no detection. */
export const detectIntent: ChatMiddleware = async (context, next) => {
  const { message } = context;
  const { content, type } = message.userMessage;
  if (type === USER_MESSAGE_TYPE.DEFAULT && !content?.payload) {
    const text = content?.text ?? '';
    Object.assign(message, findStaticIntent(text) ?? (await understand(text, context)));
  }
  await next();
};

/** Recognizes a few texts without Dialogflow, such as the ones typed to test the chat. */
export function findStaticIntent(text: string): undefined | Understanding {
  const normalized = text.trim().toLowerCase();
  const [word = ''] = normalized.split(' ');
  const staticIntent = STATIC_INTENTS.find(
    ({ triggers: { firstWord = [], fullEqual = [], regex = [] } }) =>
      fullEqual.includes(normalized) || firstWord.includes(word) || regex.some((pattern) => pattern.test(text)),
  );
  return staticIntent && { intent: { displayName: staticIntent.displayName } };
}

async function understand(text: string, { conversation, message }: ChatContext): Promise<Understanding> {
  const { language } = message;
  const [understood, detectedLanguage] = await Promise.all([
    askDialogflow(conversation, language, text),
    detectLanguage(text),
  ]);
  if (!understood) {
    // No second call: the visitor would only wait longer. Google Translate, which has the same credentials, often fails
    // too, and leaves the guess of the local library: on a short text, it is often a wrong language
    if (!isLanguage(detectedLanguage)) return { detectedLanguage: null };
    if (detectedLanguage === language) return { detectedLanguage };
    return { detectedLanguage, isDifferentLanguage: true, isSupportedLanguage: true };
  }
  const isUnderstood = !understood.intent.isFallback;
  if (isUnderstood || !detectedLanguage || detectedLanguage === language) return { ...understood, detectedLanguage };

  // the text may be in the other language of the site, even when a third one is detected: the detection can be wrong
  const otherLanguage = getOtherLanguage(language);
  const secondTry = await askDialogflow(conversation, otherLanguage, text);
  if (secondTry && !secondTry.intent.isFallback) {
    return { ...secondTry, detectedLanguage: otherLanguage, isDifferentLanguage: true, isSupportedLanguage: true };
  }
  return {
    ...understood,
    detectedLanguage,
    isDifferentLanguage: true,
    isSupportedLanguage: isLanguage(detectedLanguage),
  };
}

/** What Dialogflow understands, or undefined when it fails: the LLM then answers, as for a text without an intent. */
async function askDialogflow(conversation: PopulatedConversation, language: string | undefined, text: string) {
  try {
    return await detectDialogflowIntent(conversation, language, text);
  } catch (error) {
    logError(logContextOf(conversation), 'Dialogflow failed', error);
    return undefined;
  }
}

/** The language of a text, or null when it is too short to tell. */
async function detectLanguage(text: string): Promise<null | string> {
  if (text.length < 10 || text.split(' ').length < 3) return null;

  // Google is only asked about a text that seems to be in no language of the site: each call is billed
  const localLanguage = detectLanguageLocally(text);
  if (isLanguage(localLanguage)) return localLanguage;
  try {
    return await withTimeout(detectLanguageWithGoogle(text), await getSetting('DETECT_LANGUAGE_TIMEOUT'));
  } catch {
    return localLanguage;
  }
}
