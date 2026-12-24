/** What became of the last message of the visitor, for the places that tell them. */
import type { Atom } from 'jotai';

import { atom } from 'jotai';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

import { answerState } from './answer';
import { isOfflineState } from './connection';
import { currentExchangeState } from './exchanges';
import { waitingMessageState } from './messages';

/** Whether the visitor can read the start of an answer that the LLM writes: its end alone can be missing. */
const isAnswerStartedState = atom((get) =>
  get(currentExchangeState)?.answers.some(
    (answer) => answer.type === RESPONSE_TYPE.LLM_RESPONSE && answer.content.text.trim() !== '',
  ),
);

/** Whether the last question has no answer: the line under it says so. The contact form says it for its own message. */
export const isAnswerMissingState = atom(
  (get) =>
    get(answerState) === 'missing' &&
    get(currentExchangeState)?.question?.content.type === USER_MESSAGE_TYPE.DEFAULT &&
    !get(isAnswerStartedState),
);

/**
 * sending: from the press to the answer of the server. unconfirmed: no answer came, or the connection is missing. The
 * message may have left all the same: the visitor can send it again, and a late confirmation closes the form.
 */
export type ContactDelivery = 'idle' | 'sending' | 'unconfirmed';

/** The message of the contact form. */
export const contactDeliveryState: Atom<ContactDelivery> = atom((get) => {
  if (get(currentExchangeState)?.question?.content.type !== USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) return 'idle';
  if (get(waitingMessageState) !== null) return 'unconfirmed';
  const answer = get(answerState);
  if (answer === 'pending') return get(isOfflineState) ? 'unconfirmed' : 'sending';
  return answer === 'missing' ? 'unconfirmed' : 'idle';
});
