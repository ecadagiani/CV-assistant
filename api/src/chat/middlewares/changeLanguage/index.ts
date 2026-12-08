import { INTENTS } from '#resources/constants/intents.ts';
import { PAYLOADS } from '#resources/constants/payloads.ts';

import type { ChatMiddleware } from '../../types.ts';

import { getEntityValue } from '../../../controllers/nluController/index.ts';

const changeLanguageMiddleware: ChatMiddleware = (_socket, conversation) => (next) => async (message) => {
  const { detectedLanguage, intent, isDifferentLanguage, isSupportedLanguage, parameters, userMessage } = message;

  let newLanguage: string | undefined;

  if (intent?.displayName === INTENTS.Q_CHANGE_LANGUAGE || userMessage.content?.payload === PAYLOADS.CHANGE_LANGUAGE) {
    // if user ask to change language
    const languageValue = getEntityValue(parameters, 'language')?.toLowerCase();
    const language2Value = getEntityValue(parameters, 'language2')?.toLowerCase();

    // if language is specified
    // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty first value gives the second
    const askedLanguage = languageValue || language2Value;
    if (askedLanguage) {
      if (['francais', 'french'].includes(askedLanguage)) {
        newLanguage = 'fr';
      } else if (['anglais', 'english'].includes(askedLanguage)) {
        newLanguage = 'en';
      }
    } else {
      // if language is not specified, we toggle the language
      newLanguage = message.language === 'fr' ? 'en' : 'fr';
    }
  } else if (detectedLanguage && isDifferentLanguage) {
    // if not change language intent
    // if detected language and is different from conversation language
    if (isSupportedLanguage) {
      // detected language is supported
      newLanguage = detectedLanguage;
    } else if (conversation.language !== 'en') {
      // detected language is not supported, and conversation language is not english
      newLanguage = 'en';
    }
  }

  if (newLanguage) {
    message.language = newLanguage;
    conversation.language = newLanguage;
    await Promise.all([message.save(), conversation.save()]);
  }
  await next(message);
};

export default changeLanguageMiddleware;
