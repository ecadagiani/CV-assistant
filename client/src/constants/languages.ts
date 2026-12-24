import type { Language } from '@cv-assistant/contract/constants.ts';

import { SUPPORTED_LANGUAGES } from '@cv-assistant/contract/constants.ts';

/** The name of each language, in itself: for the visitor who does not read the other. */
const NAMES: Record<Language, string> = { en: 'English', fr: 'Français' };

export const LANGUAGES = SUPPORTED_LANGUAGES.map((code) => ({ code, name: NAMES[code] }));
