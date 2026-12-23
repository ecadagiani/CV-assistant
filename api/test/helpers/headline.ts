import type { Language } from '@cv-assistant/contract/constants.ts';

import i18next from 'i18next';

import { SUPPORTED_LANGUAGES } from '../../src/constants.ts';

/**
 * Runs the callback as if the resources held this headline, then restores theirs. A language left out has no text:
 * `{}` stands for resources without a headline. Needs i18n initialized.
 */
export async function withHeadline<Result>(
  headline: Partial<Record<Language, string>>,
  callback: () => Promise<Result> | Result,
): Promise<Result> {
  const originals = SUPPORTED_LANGUAGES.map((language) => ({
    language,
    text: i18next.getResource(language, 'message', 'headline') as string | undefined,
  }));
  // i18next reads an undefined text as a missing key
  const setHeadline = (language: Language, text: string | undefined): void => {
    i18next.addResources(language, 'message', { headline: text });
  };

  for (const language of SUPPORTED_LANGUAGES) setHeadline(language, headline[language]);
  try {
    return await callback();
  } finally {
    for (const { language, text } of originals) setHeadline(language, text);
  }
}
