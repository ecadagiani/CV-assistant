import type { UserMessage } from '@cv-assistant/contract/payloads.ts';
import type { AppStore } from 'src/store/types';

import { RESPONSE_TYPE } from 'src/constants';
import { letAnswerChangeLanguage } from 'src/i18n';
import { emitSendUserMessage } from 'src/services/socket';
import { answerState } from 'src/store/answer';
import { connectionState } from 'src/store/connection';
import { addMessageState, waitingMessageState } from 'src/store/messages';
import { isReadOnlyState } from 'src/store/urlFlags';
import { uniqueId } from 'src/utils/uniqueId';

/** Sends the message that waits, if any, once the conversation is open. */
export function sendWaitingMessage(store: AppStore): void {
  const message = store.get(waitingMessageState);
  if (!message || store.get(connectionState) !== 'open') return;

  store.set(waitingMessageState, null);
  store.set(addMessageState, message);
  store.set(answerState, 'pending');
  emitSendUserMessage(message.content);
}

/**
 * Sends a message of the visitor, at once or as soon as the conversation is open. Only the last one waits.
 * Every message goes through here, whichever control asked: in incognito mode, where the conversation is read without
 * being written to, it is dropped.
 */
export function sendMessage(store: AppStore, content: UserMessage): void {
  if (store.get(isReadOnlyState)) return;

  letAnswerChangeLanguage();
  // the answer to an earlier message is no longer awaited
  store.set(answerState, 'none');
  store.set(waitingMessageState, {
    content,
    date: new Date(),
    id: uniqueId('user_message-'),
    isOwn: true,
    type: RESPONSE_TYPE.USER_MESSAGE,
  });
  sendWaitingMessage(store);
}
