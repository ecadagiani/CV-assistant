import i18next from 'i18next';

import { DEFAULT_LANGUAGE } from '../../../config/index.ts';

/** Translates a text of the `message` namespace, with the variables its sentence takes. */
export function getMessageTranslation(key: string, language: string | undefined, variables = {}): string {
  return i18next.t(`message:${key}`, { lng: language ?? DEFAULT_LANGUAGE, ...variables });
}
