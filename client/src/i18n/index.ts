import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import type { Language } from '@cv-assistant/contract/constants.ts';
import type { LanguageSource } from '@cv-assistant/contract/payloads.ts';

import { isLanguage, SUPPORTED_LANGUAGES } from '@cv-assistant/contract/constants.ts';
import { safeLocalStorage } from 'src/utils/safeLocalStorage';

import en from './en';
import fr from './fr';

/** Types `t`: a key without a text does not compile. */
declare module 'i18next' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- only an interface can extend the one of i18next
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}

const DEFAULT_LANGUAGE: Language = 'en';

/** Where the browser keeps the language that the visitor chose. */
const CHOICE_KEY = 'chosenLanguage';

// past versions saved a language there that the visitor had not chosen
safeLocalStorage.removeItem('i18nextLng');

/** The choice of the last visit, or the first language of the browser that the page has: "fr" for "fr-CA". */
function getFirstLanguage(): Language {
  const tags = [safeLocalStorage.getItem(CHOICE_KEY) ?? '', ...navigator.languages];
  return tags.map((tag) => tag.replace(/-.*/, '')).find(isLanguage) ?? DEFAULT_LANGUAGE;
}

void i18n.use(initReactI18next).init({
  fallbackLng: DEFAULT_LANGUAGE,
  interpolation: { escapeValue: false }, // React escapes the texts
  lng: getFirstLanguage(),
  resources: { en: { translation: en }, fr: { translation: fr } } satisfies Record<Language, unknown>,
  supportedLngs: SUPPORTED_LANGUAGES,
});

/*
 * Once the page is open, the last thing that the visitor does decides its language:
 * - they choose one on the page, or ask for it in the chat: the next visits keep it;
 * - they write in the other one: the page follows, for this visit only.
 */

/** False once the visitor has chosen a language since their last question. */
let canAnswerChangeLanguage = false;

export function chooseLanguage(code: Language): void {
  canAnswerChangeLanguage = false;
  safeLocalStorage.setItem(CHOICE_KEY, code);
  void i18n.changeLanguage(code);
}

/** Called for each question: its answer can change the language, unless the visitor chooses one in the meantime. */
export function letAnswerChangeLanguage(): void {
  canAnswerChangeLanguage = true;
}

export function followAnswerLanguage(code: string, source: LanguageSource): void {
  if (!canAnswerChangeLanguage || !isLanguage(code)) return;
  if (source === 'request') safeLocalStorage.setItem(CHOICE_KEY, code);
  void i18n.changeLanguage(code);
}

/** The language of the page. */
export function useLanguage(): Language {
  const { language } = useTranslation().i18n;
  return isLanguage(language) ? language : DEFAULT_LANGUAGE;
}

export default i18n;
