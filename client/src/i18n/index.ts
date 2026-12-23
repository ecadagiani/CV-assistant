import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import type { Language } from '@cv-assistant/contract/constants.ts';

import { LANGUAGES } from 'src/constants/languages';
import { safeLocalStorage } from 'src/utils/safeLocalStorage';

import en from './en';
import fr from './fr';

/** Types `t` with the texts of the page: a key that none of them has does not compile. */
declare module 'i18next' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- only an interface can complete the one of i18next
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}

const DEFAULT_LANGUAGE: Language = 'en';
/** Where the browser keeps the language that the visitor chose. */
const CHOICE_KEY = 'chosenLanguage';

// it can hold a language that the visitor did not choose
safeLocalStorage.removeItem('i18nextLng');

const isLanguage = (code: string): code is Language => LANGUAGES.some((language) => language.code === code);

/** The language that the visitor chose, or the first one of their browser that the page has: "fr" for "fr-CA". */
function getFirstLanguage(): Language {
  const tags = [safeLocalStorage.getItem(CHOICE_KEY) ?? '', ...navigator.languages];
  return tags.map((tag) => tag.replace(/-.*/, '')).find(isLanguage) ?? DEFAULT_LANGUAGE;
}

void i18n.use(initReactI18next).init({
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: {
    escapeValue: false, // react already safes from xss => https://www.i18next.com/translation-function/interpolation#unescape
  },
  lng: getFirstLanguage(),
  resources: { en: { translation: en }, fr: { translation: fr } } satisfies Record<Language, unknown>,
  supportedLngs: LANGUAGES.map(({ code }) => code),
});

/** Gives the page the language that the visitor chose, in this visit and in the next ones. */
export function chooseLanguage(code: Language): void {
  safeLocalStorage.setItem(CHOICE_KEY, code);
  void i18n.changeLanguage(code);
}

/** The language of the page. */
export function useLanguage(): Language {
  const { language } = useTranslation().i18n;
  return isLanguage(language) ? language : DEFAULT_LANGUAGE;
}

export default i18n;
