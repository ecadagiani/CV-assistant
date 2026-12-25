/** The buttons under the conversation: what the visitor can ask next. */
import { atom } from 'jotai';

import type { ChatButton } from '@cv-assistant/contract/payloads.ts';

import { uniqueId } from 'src/utils/uniqueId';

/** The server gives no id to its buttons, and the list of the page needs one. */
export type StoredReply = { id: string } & ChatButton;

export const repliesState = atom<StoredReply[]>([]);

/** Write-only: replaces the buttons with those of the server. */
export const showRepliesState = atom(null, (_get, set, buttons: ChatButton[]) => {
  set(
    repliesState,
    buttons.map((button) => ({ ...button, id: uniqueId('button-') })),
  );
});
