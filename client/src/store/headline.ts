import { atom } from 'jotai';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

/** The lines under the name, one per line of the text. */
export const headlineState = atom<LocalizedText | null>(null);
