import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import type { Language } from 'src/constants/languages';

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

const CODES: readonly string[] = LANGUAGES.map(({ code }) => code);
const DEFAULT_CODE = 'en';
/** Where the browser keeps the language that the visitor chose. */
const CHOICE_KEY = 'chosenLanguage';

// a language that the site once detected and kept by itself: the visitor never chose it
safeLocalStorage.removeItem('i18nextLng');

/** The language that the visitor chose, or the first one of their browser that the page has: "fr" for "fr-CA". */
function getFirstLanguage(): string {
  const tags = [safeLocalStorage.getItem(CHOICE_KEY) ?? '', ...navigator.languages];
  return tags.map((tag) => tag.replace(/-.*/, '')).find((code) => CODES.includes(code)) ?? DEFAULT_CODE;
}

void i18n.use(initReactI18next).init({
  fallbackLng: DEFAULT_CODE,
  interpolation: {
    escapeValue: false, // react already safes from xss => https://www.i18next.com/translation-function/interpolation#unescape
  },
  lng: getFirstLanguage(),
  resources: { en: { translation: en }, fr: { translation: fr } },
  supportedLngs: CODES,
});

/** Gives the page the language that the visitor chose, in this visit and in the next ones. */
export function chooseLanguage(code: Language): void {
  safeLocalStorage.setItem(CHOICE_KEY, code);
  void i18n.changeLanguage(code);
}

export default i18n;
