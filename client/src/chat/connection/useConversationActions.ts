import { useStore } from 'jotai';

import { USER_MESSAGE_TYPE } from 'src/constants';
import i18n from 'src/i18n';

import { openConversation, restartConversation, undoRestart } from './conversation';
import { sendMessage } from './sendMessage';

/** What the controls of the page can do with the conversation. */
export function useConversationActions() {
  const store = useStore();

  const sendDefaultMessage = (content: { payload?: string | undefined; text?: string | undefined }) => {
    sendMessage(store, { content, language: i18n.language, type: USER_MESSAGE_TYPE.DEFAULT });
  };

  const sendContactMessage = (content: { body: string; email: string; name: string }) => {
    sendMessage(store, { content, language: i18n.language, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND });
  };

  const sendCancelContactMessage = () => {
    sendMessage(store, { content: {}, language: i18n.language, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL });
  };

  const restart = () => {
    restartConversation(store);
  };

  const undo = () => {
    undoRestart(store);
  };

  /** Opens the conversation again, after a failure. */
  const retryStart = () => {
    void openConversation(store);
  };

  return { restart, retryStart, sendCancelContactMessage, sendContactMessage, sendDefaultMessage, undo };
}
