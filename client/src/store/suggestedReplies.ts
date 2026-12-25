/** What the visitor can ask next, in one press. */
import { atom } from 'jotai';

import type { ChatButton } from '@cv-assistant/contract/payloads.ts';

import { uniqueId } from 'src/utils/uniqueId';

/** The server gives no id to its buttons, and the list of the page needs one. */
type SuggestedReply = { id: string } & ChatButton;

export const suggestedRepliesState = atom<SuggestedReply[]>([]);

export const showSuggestedRepliesAction = atom(null, (_get, set, buttons: ChatButton[]) => {
  set(
    suggestedRepliesState,
    buttons.map((button) => ({ ...button, id: uniqueId('button-') })),
  );
});
