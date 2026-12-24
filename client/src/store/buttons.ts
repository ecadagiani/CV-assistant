import { atom } from 'jotai';

import type { ChatButton } from '@cv-assistant/contract/payloads.ts';

import { uniqueId } from 'src/utils/uniqueId';

/** A button of the server, with the id the list renders it under. */
export type StoredButton = { id: string } & ChatButton;

export const buttonsState = atom<StoredButton[]>([]);

/** Write-only: shows the buttons of the server in place of the others. */
export const showButtonsState = atom(null, (_get, set, buttons: ChatButton[]) => {
  set(
    buttonsState,
    buttons.map((button) => ({ ...button, id: uniqueId('button-') })),
  );
});
