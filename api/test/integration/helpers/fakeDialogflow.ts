/** Dialogflow in the integration tests (see setup.ts): it recognizes nothing, unless a test scripts an intent. */
import { vi } from 'vitest';

import type { detectDialogflowIntent as detectRealIntent } from '../../../src/controllers/nluController.ts';

type DetectIntent = typeof detectRealIntent;
export type Understanding = Awaited<ReturnType<DetectIntent>>;

export const UNKNOWN_INTENT: Understanding = {
  intent: { displayName: 'Default Fallback Intent', isFallback: true },
  parameters: null,
};

export const detectDialogflowIntent = vi.fn<DetectIntent>(() => Promise.resolve(UNKNOWN_INTENT));

/** Dialogflow recognizes this intent in the next text, with these parameters. */
export function scriptIntent(displayName: string, parameters: Understanding['parameters'] = null): void {
  detectDialogflowIntent.mockResolvedValueOnce({ intent: { displayName, isFallback: false }, parameters });
}

/** Dialogflow recognizes nothing in the next text. Only needed before a scriptIntent: it can get a text twice. */
export function scriptUnknownIntent(): void {
  detectDialogflowIntent.mockResolvedValueOnce(UNKNOWN_INTENT);
}
