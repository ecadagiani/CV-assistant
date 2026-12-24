import type { Language } from '@cv-assistant/contract/constants.ts';

import i18next from 'i18next';

import { SUPPORTED_LANGUAGES } from '../../../src/constants.ts';

/** Runs the callback as if the resources held this headline, then restores theirs. `{}` stands for no headline. */
export async function withHeadline(
  headline: Partial<Record<Language, string>>,
  callback: () => Promise<void>,
): Promise<void> {
  const originals = SUPPORTED_LANGUAGES.map((language) => ({
    language,
    text: i18next.getResource(language, 'message', 'headline') as string | undefined,
  }));

  for (const language of SUPPORTED_LANGUAGES) setHeadline(language, headline[language]);
  try {
    await callback();
  } finally {
    for (const { language, text } of originals) setHeadline(language, text);
  }
}

/** i18next reads an undefined text as a missing key. */
function setHeadline(language: Language, text: string | undefined): void {
  i18next.addResources(language, 'message', { headline: text });
}
