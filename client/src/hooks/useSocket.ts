import { useSetAtom, useStore } from 'jotai';
import { uniqueId } from 'lodash';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';

import type { UserMessage } from 'contract/payloads';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';
import resetSocket from 'src/controllers/Socket/resetSocket';
import SocketContext from 'src/controllers/Socket/socketContext';
import { emitSendUserMessage } from 'src/services/socket';
import { isChatLoaderVisibleState, isInputDisabledState } from 'src/store/chat';
import { addMessageState } from 'src/store/messages';

/** Omit that keeps each member of a union apart. */
type DistributiveOmit<Union, Key extends PropertyKey> = Union extends unknown ? Omit<Union, Key> : never;

export function useSocket() {
  const context = useContext(SocketContext);
  const store = useStore();
  const { i18n } = useTranslation();
  const setChatLoaderVisible = useSetAtom(isChatLoaderVisibleState);
  const setInputDisabled = useSetAtom(isInputDisabledState);
  const addMessage = useSetAtom(addMessageState);

  const templateSendMessage = (message: DistributiveOmit<UserMessage, 'language'>) => {
    const { content, type } = message;
    if (context.isConnected) {
      // send message
      setInputDisabled(true);
      setChatLoaderVisible(true);
      emitSendUserMessage({ ...message, language: i18n.language });

      // add user message to the list
      addMessage({
        content: { content, type },
        date: new Date(),
        id: uniqueId('user_message-'),
        isOwn: true,
        type: RESPONSE_TYPE.USER_MESSAGE,
      });
    }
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

  return {
    isConnected: context.isConnected,
    reset,
    sendCancelContactMessage,
    sendContactMessage,
    sendDefaultMessage,
  };
}
