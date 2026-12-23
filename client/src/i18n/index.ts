import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import type { Language } from '@cv-assistant/contract/constants.ts';
import type { LanguageSource } from '@cv-assistant/contract/payloads.ts';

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

/*
 * After the opening, only the visitor changes the language of the page, and the last thing that they do wins:
 * - they choose it, with a control of the page or by asking for it in the chat: for this visit and for the next ones;
 * - they write in the other one: the page follows the answer, for this visit.
 */

/** Whether an answer can still change the language: the visitor has chosen none since their last question. */
let canAnswerChangeLanguage = false;

/** Gives the page the language that the visitor chooses. */
export function chooseLanguage(code: Language): void {
  canAnswerChangeLanguage = false;
  safeLocalStorage.setItem(CHOICE_KEY, code);
  void i18n.changeLanguage(code);
}

/** Lets the answer to the question that the visitor asks change the language, as long as they choose none meanwhile. */
export function letAnswerChangeLanguage(): void {
  canAnswerChangeLanguage = true;
}

/** Gives the page the language of an answer, for the reason that the server gives. */
export function followAnswerLanguage(code: string, source: LanguageSource): void {
  if (!canAnswerChangeLanguage || !isLanguage(code)) return;
  if (source === 'request') chooseLanguage(code);
  else void i18n.changeLanguage(code);
}

/** The language of the page. */
export function useLanguage(): Language {
  const { language } = useTranslation().i18n;
  return isLanguage(language) ? language : DEFAULT_LANGUAGE;
}

export default i18n;
