import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

import en from './en';
import fr from './fr';

void i18n
  .use(LanguageDetector) // detect user language: https://github.com/i18next/i18next-browser-languageDetector
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    defaultNS: 'common',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // react already safes from xss => https://www.i18next.com/translation-function/interpolation#unescape
    },
    ns: ['common', 'userMessage'],
    resources: {
      en,
      fr,
    },

    supportedLngs: ['en', 'fr'],
  });

// init is synchronous with inline resources, so the formatter exists
const { formatter } = i18n.services;
if (!formatter) throw new TypeError('i18next has no formatter');
formatter.add('blockquote', (value: string) =>
  // replace all "\n" with "\n > " to make the blockquote
  value.replace(/\n/g, '\n> '),
);

export default i18n;
