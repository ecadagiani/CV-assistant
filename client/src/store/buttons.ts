import { atomWithReset } from 'jotai/utils';

import type { ChatButton } from 'contract/payloads';

/** A button of the server, with the id the list renders it under. */
export type StoredButton = { id: string } & ChatButton;

export const buttonsState = atomWithReset<StoredButton[]>([]);
