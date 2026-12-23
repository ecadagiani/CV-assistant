import type { Language } from '@cv-assistant/contract/constants.ts';

/** The languages of the page, each one named in itself, for the visitor who does not read the other. */
export const LANGUAGES = [
  { code: 'fr', name: 'Français' },
  { code: 'en', name: 'English' },
] as const satisfies readonly { code: Language; name: string }[];
