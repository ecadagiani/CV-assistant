import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import { LANGUAGES } from 'src/constants/languages';

import en from './en';
import fr from './fr';

void i18n
  .use(LanguageDetector) // detect user language: https://github.com/i18next/i18next-browser-languageDetector
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    defaultNS: 'common',
    detection: {
      // "fr-FR" asks for "fr": without this, i18next prefers any exact match after it, even the lang of index.html
      convertDetectedLanguage: (code) => code.replace(/-.*/, ''),
    },
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // react already safes from xss => https://www.i18next.com/translation-function/interpolation#unescape
    },
    ns: ['common', 'userMessage'],
    resources: {
      en,
      fr,
    },

    supportedLngs: LANGUAGES.map(({ code }) => code),
  });

// init is synchronous with inline resources, so the formatter exists
const { formatter } = i18n.services;
if (!formatter) throw new TypeError('i18next has no formatter');
formatter.add('blockquote', (value: string) =>
  // replace all "\n" with "\n > " to make the blockquote
  value.replace(/\n/g, '\n> '),
);

export default i18n;
