import { STATIC_INTENTS } from '#resources/constants/intents.ts';

import type { StaticIntentData } from '../../../resourceShapes.ts';
import type { ChatMiddleware } from '../../types.ts';

import { SUPPORTED_LANGUAGES } from '../../../config/index.ts';
import { USER_MESSAGE_TYPE } from '../../../constants.ts';
import { detectLanguageGT, detectLanguageLocal, DFdetectIntent } from '../../../controllers/nluController/index.ts';
import { getSetting } from '../../../controllers/settingController/index.ts';
import { logInfo } from '../../../utils/logger/index.ts';
import { withTimeout } from '../../../utils/promise/index.ts';

const supportedLanguages: readonly string[] = SUPPORTED_LANGUAGES;

/** The language of a text, or null when it is too short to tell. */
async function detectLanguage(text: string): Promise<null | string> {
  if (text.length < 10 || text.split(' ').length < 3) {
    // if text is too short or too few words, we do not detect language
    return null;
  }

  const localResult = detectLanguageLocal(text);

  // SIMPLE CASE: (to avoid to much google translate API calls)
  // if detected language is find in local and is a supported result
  if (localResult && supportedLanguages.includes(localResult)) {
    return localResult;
  }

  const DETECT_LANGUAGE_TIMEOUT = await getSetting('DETECT_LANGUAGE_TIMEOUT');
  try {
    // detect language with Google Translate
    const gtResult = await withTimeout(detectLanguageGT(text), DETECT_LANGUAGE_TIMEOUT);
    return gtResult;
  } catch {
    return localResult;
  }
}

function detectStaticIntent(text: string): { displayName: string } | null {
  const findedIntent = STATIC_INTENTS.find((staticIntent: StaticIntentData) => {
    const { firstWord, fullEqual, regex } = staticIntent.triggers;
    if (fullEqual) {
      if (fullEqual.includes(text.trim().toLowerCase())) return true;
    }
    if (firstWord) {
      const words = text.trim().split(' ');
      const [word] = words;
      if (word !== undefined && firstWord.includes(word.toLowerCase())) return true;
    }
    if (regex) {
      // eslint-disable-next-line security/detect-non-literal-regexp -- patterns from the static intents of the resources
      if (regex.some((reg) => new RegExp(reg).test(text))) return true;
    }
    return false;
  });
  if (findedIntent) return { displayName: findedIntent.displayName };
  return null;
}

const findIntentMiddleware: ChatMiddleware = (_socket, conversation) => (next) => async (message) => {
  // do not have to check intent, if we have payload or not a default message
  if (message.userMessage.content?.payload || message.userMessage.type !== USER_MESSAGE_TYPE.DEFAULT) {
    void logInfo(
      { conversationId: conversation._id, userId: conversation.user._id },
      'findIntent - no need to detect intent we have payload or not a default message',
    );
    await next(message);
    return;
  }

  const text = message.userMessage.content?.text;
  if (text === undefined) throw new TypeError('The user message has no text');

  // detect static intent
  const staticIntent = detectStaticIntent(text);
  if (staticIntent) {
    message.intent = staticIntent;
    void logInfo(
      { conversationId: conversation._id, userId: conversation.user._id },
      'findIntent - staticIntent',
      staticIntent.displayName,
    );
    await next(message);
    return;
  }

  // detect intent
  const [{ intent, parameters }, detectedLanguage] = await Promise.all([
    DFdetectIntent(conversation, message.language, text),
    detectLanguage(text),
  ]);
  message.intent = intent;
  message.parameters = parameters;
  message.detectedLanguage = detectedLanguage;

  // if is fallback
  if (intent.isFallback && detectedLanguage && detectedLanguage !== message.language) {
    // if language detected is different from conversation language
    message.isDifferentLanguage = true;

    // if language is different, we test intent with language toggled
    // even if the language is not supported, we test the intent detection, because the language detection could be false
    const secondLanguage = message.language === 'en' ? 'fr' : 'en';
    const secondIntentDetection = await DFdetectIntent(conversation, secondLanguage, text);

    if (!secondIntentDetection.intent.isFallback) {
      // toggle language give NO fallback
      message.intent = secondIntentDetection.intent;
      message.parameters = secondIntentDetection.parameters;
      message.detectedLanguage = secondLanguage;
      message.isSupportedLanguage = true;
    } else {
      // toggle language give fallback
      // we give the detected language
      message.detectedLanguage = detectedLanguage;
      message.isSupportedLanguage = supportedLanguages.includes(detectedLanguage);
    }
  }

  if (message.intent.displayName) {
    void logInfo(
      { conversationId: conversation._id, userId: conversation.user._id },
      'findIntent - intent',
      message.intent.displayName,
    );
  }
  if (message.parameters) {
    void logInfo(
      { conversationId: conversation._id, userId: conversation.user._id },
      'findIntent - parameters',
      message.parameters,
    );
  }
  void logInfo({ conversationId: conversation._id, userId: conversation.user._id }, 'findIntent - language', {
    detectedLanguage,
    isDifferentLanguage: message.isDifferentLanguage,
    isSupportedLanguage: message.isSupportedLanguage,
  });

  await next(message);
};

export default findIntentMiddleware;
