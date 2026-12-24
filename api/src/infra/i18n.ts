import i18next from 'i18next';
import Backend from 'i18next-fs-backend';

import { DEFAULT_LANGUAGE, RESOURCES_DIR } from '../config.ts';
import { SUPPORTED_LANGUAGES } from '../constants.ts';

/** Loads the texts of the chatbot, in every language. */
export async function initI18n(): Promise<void> {
  await i18next.use(Backend).init({
    backend: { loadPath: `${RESOURCES_DIR}/locales/{{lng}}/{{ns}}.json` },
    fallbackLng: DEFAULT_LANGUAGE,
    lng: DEFAULT_LANGUAGE,
    ns: ['common', 'message', 'variables', 'button', 'timeline', 'skills'],
    preload: SUPPORTED_LANGUAGES,
    // by default, i18next 27 shows the key of an empty text
    returnEmptyString: true,
  });
}
