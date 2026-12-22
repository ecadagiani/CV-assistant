import type { PrimitiveAtom } from 'jotai';

import { atom } from 'jotai';

import type { LocalizedText } from '@cv-assistant/contract/payloads.ts';

/** The lines under the name, one per line of the text; null without them. */
export const headlineState: PrimitiveAtom<LocalizedText | null> = atom<LocalizedText | null>(null);
