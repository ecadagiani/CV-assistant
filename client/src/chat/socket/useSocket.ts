import { useSetAtom, useStore } from 'jotai';
import uniqueId from 'lodash/uniqueId';
import { useTranslation } from 'react-i18next';

import type { UserMessage } from '@cv-assistant/contract/payloads.ts';

import openConversation from 'src/chat/socket/openConversation';
import resetSocket from 'src/chat/socket/resetSocket';
import { useSocketContext } from 'src/chat/socket/socketContext';
import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';
import { emitSendUserMessage } from 'src/services/socket';
import { incognitoState, isAnswerPendingState } from 'src/store/chat';
import { addMessageState } from 'src/store/messages';

/** Omit that keeps each member of a union apart. */
type DistributiveOmit<Union, Key extends PropertyKey> = Union extends unknown ? Omit<Union, Key> : never;

export function useSocket() {
  const { isConnected } = useSocketContext();
  const store = useStore();
  const { i18n } = useTranslation();
  const setAnswerPending = useSetAtom(isAnswerPendingState);
  const addMessage = useSetAtom(addMessageState);

  /**
   * Every message of the visitor goes through here: it is dropped while the socket is disconnected, and in
   * incognito mode, where the conversation is read without being written to, whichever control asked.
   */
  const templateSendMessage = (message: DistributiveOmit<UserMessage, 'language'>) => {
    const { content, type } = message;
    // read from the store rather than with useAtomValue: the guard needs no subscription, so no re-render for it
    if (!isConnected || store.get(incognitoState)) return;

    // send message
    setAnswerPending(true);
    emitSendUserMessage({ ...message, language: i18n.language });

    // add user message to the list
    addMessage({
      content: { content, type },
      date: new Date(),
      id: uniqueId('user_message-'),
      isOwn: true,
      type: RESPONSE_TYPE.USER_MESSAGE,
    });
  };

  const sendDefaultMessage = ({ payload, text }: { payload?: string | undefined; text?: string | undefined }) => {
    templateSendMessage({
      content: { payload, text },
      type: USER_MESSAGE_TYPE.DEFAULT,
    });
  };

  const sendContactMessage = ({ body, email, name }: { body: string; email: string; name: string }) => {
    templateSendMessage({
      content: { body, email, name },
      type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
    });
  };

  const sendCancelContactMessage = () => {
    templateSendMessage({
      content: {},
      type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL,
    });
  };

  const reset = () => {
    resetSocket(store);
  };

  /** Opens the conversation again, after a start that failed. */
  const retryStart = () => {
    void openConversation(store);
  };

  return {
    isConnected,
    reset,
    retryStart,
    sendCancelContactMessage,
    sendContactMessage,
    sendDefaultMessage,
  };
}
