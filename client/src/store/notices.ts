/** The line above the input: what the visitor must know before they write. */
import { atom } from 'jotai';

import { DEFAULT_INPUT_MAX_LENGTH, USER_MESSAGE_TYPE } from 'src/constants';

import type { Connection } from './connection';

import { isSendingBlockedState } from './answer';
import { connectionState } from './connection';
import { isContactFormOpenState } from './contact';
import { undoableConversationState } from './conversation';
import { currentExchangeState, lastVisitorMessageTypeState } from './exchanges';
import { isContactEmptyState, questionValueState } from './input';

export type Notice =
  | { charactersLeft: number; type: 'charactersLeft' }
  | { conversationId: string; type: 'cleared' }
  | { type: 'draftKept' | 'failed' | 'lost' | 'slow' | 'textKept' };

type NoticeSituation = {
  charactersLeft: number;
  connection: Connection;
  /** The visitor cancelled the contact form with something in it. */
  isDraftKept: boolean;
  /** The visitor sent a text while an answer was on its way. */
  isTextKept: boolean;
  /** The conversation that a restart took away, as long as it can come back. */
  undoableId: null | string;
};

/** From this number of characters left, the input counts them. */
export const CHARACTERS_LEFT_SHOWN = 40;

/** The line has room for one notice: the first that is true, the most urgent first. */
export function chooseNotice(situation: NoticeSituation): Notice | null {
  const { charactersLeft, connection, isDraftKept, isTextKept, undoableId } = situation;
  if (connection === 'failed' || connection === 'lost' || connection === 'slow') return { type: connection };
  if (undoableId !== null) return { conversationId: undoableId, type: 'cleared' };
  if (isDraftKept) return { type: 'draftKept' };
  if (isTextKept) return { type: 'textKept' };
  if (charactersLeft <= CHARACTERS_LEFT_SHOWN) return { charactersLeft, type: 'charactersLeft' };
  return null;
}

/** The exchange that was waiting for its answer when the visitor tried to send the next text. */
const textKeptInExchangeState = atom<null | string>(null);

/** Write-only: the visitor tries to send a text before the last question has its answer. */
export const keepTextState = atom(null, (get, set) => {
  set(textKeptInExchangeState, get(currentExchangeState)?.id ?? null);
});

const isTextKeptState = atom((get) => {
  const exchangeId = get(currentExchangeState)?.id;
  return (
    exchangeId !== undefined &&
    exchangeId === get(textKeptInExchangeState) &&
    get(isSendingBlockedState) &&
    get(questionValueState).value.trim() !== ''
  );
});

/** Until the next question. The draft outlives this notice: the form opens with it again. */
const isDraftKeptState = atom((get) => {
  const isCancelled = get(lastVisitorMessageTypeState) === USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL;
  return isCancelled && !get(isContactEmptyState);
});

export const currentNoticeState = atom((get) => {
  const hasQuestionField = !get(isContactFormOpenState);
  return chooseNotice({
    charactersLeft: hasQuestionField ? DEFAULT_INPUT_MAX_LENGTH - get(questionValueState).value.length : Infinity,
    connection: get(connectionState),
    isDraftKept: hasQuestionField && get(isDraftKeptState),
    isTextKept: hasQuestionField && get(isTextKeptState),
    undoableId: get(undoableConversationState)?.id ?? null,
  });
});
