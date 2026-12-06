import { uniqueId } from 'lodash';
import { useCallback, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { useSetRecoilState } from 'recoil';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';
import resetSocket from 'src/controllers/Socket/resetSocket';
import SocketContext from 'src/controllers/Socket/socketContext';
import { emitSendUserMessage } from 'src/services/socket';
import { isChatLoaderVisibleState, isInputDisabledState } from 'src/store/chat';
import { addMessageStateSelector } from 'src/store/messages';

export function useSocket() {
  const context = useContext(SocketContext);
  const { i18n } = useTranslation();
  const setChatLoaderVisible = useSetRecoilState(isChatLoaderVisibleState);
  const setInputDisabled = useSetRecoilState(isInputDisabledState);
  const addMessage = useSetRecoilState(addMessageStateSelector);

  const templateSendMessage = useCallback(
    ({ content, type }) => {
      if (context.isConnected) {
        // send message
        setInputDisabled(true);
        setChatLoaderVisible(true);
        emitSendUserMessage({ content, language: i18n.language, type });

        // add user message to the list
        addMessage({
          content: { content, type },
          date: new Date(),
          id: uniqueId('user_message-'),
          isOwn: true,
          type: RESPONSE_TYPE.USER_MESSAGE,
        });
      }
    },
    [context.isConnected, i18n.language, addMessage, setChatLoaderVisible, setInputDisabled],
  );

  const sendDefaultMessage = useCallback(
    ({ payload, text }) =>
      templateSendMessage({
        content: { payload, text },
        type: USER_MESSAGE_TYPE.DEFAULT,
      }),
    [templateSendMessage],
  );

  const sendContactMessage = useCallback(
    ({ body, email, name }) =>
      templateSendMessage({
        content: { body, email, name },
        type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
      }),
    [templateSendMessage],
  );

  const sendCancelContactMessage = useCallback(
    () =>
      templateSendMessage({
        content: {},
        type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL,
      }),
    [templateSendMessage],
  );

  return {
    isConnected: context.isConnected,
    reset: resetSocket,
    sendCancelContactMessage,
    sendContactMessage,
    sendDefaultMessage,
  };
}
