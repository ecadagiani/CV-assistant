import type { Language } from '@cv-assistant/contract/constants.ts';

import { SUPPORTED_LANGUAGES } from '@cv-assistant/contract/constants.ts';

/** Each language under its own name, for a visitor who does not read the other one. */
const NAMES: Record<Language, string> = { en: 'English', fr: 'Français' };

export const LANGUAGES = SUPPORTED_LANGUAGES.map((code) => ({ code, name: NAMES[code] }));
