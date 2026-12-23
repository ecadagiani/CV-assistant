import i18next from 'i18next';
import Backend from 'i18next-fs-backend';

import { DEFAULT_LANGUAGE, NODE_APP_PATH, RESOURCES_DIR } from '../../config/index.ts';
import { SUPPORTED_LANGUAGES } from '../../constants.ts';

async function initI18n() {
  return i18next.use(Backend).init({
    backend: {
      loadPath: `${NODE_APP_PATH ?? ''}/${RESOURCES_DIR}/locales/{{lng}}/{{ns}}.json`,
    },
    debug: false,
    fallbackLng: DEFAULT_LANGUAGE,
    lng: DEFAULT_LANGUAGE,
    ns: ['common', 'message', 'variables', 'button', 'timeline', 'skills'],
    preload: SUPPORTED_LANGUAGES,
    // an empty translation is shown as empty: the default of i18next 27 shows its key instead
    returnEmptyString: true,
  });
}

export default initI18n;
