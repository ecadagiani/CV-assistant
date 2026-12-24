/** What became of the last message of the visitor. */
import type { Atom } from 'jotai';

import { atom } from 'jotai';

import { USER_MESSAGE_TYPE } from 'src/constants';

import { answerState } from './answer';
import { isOfflineState } from './connection';
import { currentExchangeState, lastVisitorMessageTypeState } from './exchanges';
import { isTextStarted, waitingMessageState } from './messages';

/** Whether the last question got no answer. The contact form says it itself for its own message. */
export const isAnswerMissingState = atom(
  (get) =>
    get(answerState) === 'missing' &&
    get(lastVisitorMessageTypeState) === USER_MESSAGE_TYPE.DEFAULT &&
    !get(currentExchangeState)?.answers.some(isTextStarted),
);

/** `unconfirmed`: no answer came, or the connection is lost. The message may have left all the same. */
export type ContactDelivery = 'idle' | 'sending' | 'unconfirmed';

export const contactDeliveryState: Atom<ContactDelivery> = atom((get) => {
  if (get(lastVisitorMessageTypeState) !== USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND) return 'idle';
  if (get(waitingMessageState) !== null) return 'unconfirmed';
  const answer = get(answerState);
  if (answer === 'pending') return get(isOfflineState) ? 'unconfirmed' : 'sending';
  return answer === 'missing' ? 'unconfirmed' : 'idle';
});
