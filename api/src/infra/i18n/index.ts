import i18next from 'i18next';
import Backend from 'i18next-fs-backend';

import { DEFAULT_LANGUAGE, NODE_APP_PATH, RESOURCES_DIR } from '../../config/index.ts';

async function initI18n() {
  return i18next.use(Backend).init({
    backend: {
      loadPath: `${NODE_APP_PATH ?? ''}/${RESOURCES_DIR}/locales/{{lng}}/{{ns}}.json`,
    },
    debug: false,
    fallbackLng: DEFAULT_LANGUAGE,
    lng: DEFAULT_LANGUAGE,
    ns: ['common', 'message', 'variables', 'button', 'timeline', 'skills', 'smalltalk'],
    preload: ['en', 'fr'],
  });
}

export default initI18n;
