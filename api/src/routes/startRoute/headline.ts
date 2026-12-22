import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

import i18next from 'i18next';

/**
 * The lines under the name of the owner of the CV, in both languages, because the visitor can switch without another
 * call. Undefined when one of them would be empty. A missing French text is the English one, as for every other text.
 */
export function getHeadline(): LocalizedText | undefined {
  const translate = (language: string): string => i18next.t('message:headline', { defaultValue: '', lng: language });
  const headline = { en: translate('en'), fr: translate('fr') };
  return headline.en && headline.fr ? headline : undefined;
}
