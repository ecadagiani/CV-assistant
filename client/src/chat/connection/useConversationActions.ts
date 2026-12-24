import { useStore } from 'jotai';
import { useTranslation } from 'react-i18next';

import type { UserMessage } from '@cv-assistant/contract/payloads.ts';

import { USER_MESSAGE_TYPE } from 'src/constants';

import { openConversation, restartConversation } from './conversation';
import { sendMessage } from './sendMessage';

/** Omit that keeps each member of a union apart. */
type DistributiveOmit<Union, Key extends PropertyKey> = Union extends unknown ? Omit<Union, Key> : never;

/** What the controls of the page do with the server. A message sent while it is not connected waits for the connection. */
export function useConversationActions() {
  const store = useStore();
  const { i18n } = useTranslation();

  const send = (message: DistributiveOmit<UserMessage, 'language'>) => {
    sendMessage(store, { ...message, language: i18n.language });
  };

  const sendDefaultMessage = (content: { payload?: string | undefined; text?: string | undefined }) => {
    send({ content, type: USER_MESSAGE_TYPE.DEFAULT });
  };

  const sendContactMessage = (content: { body: string; email: string; name: string }) => {
    send({ content, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND });
  };

  const sendCancelContactMessage = () => {
    send({ content: {}, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL });
  };

  /** Opens the conversation again, after a failure. */
  const retryStart = () => {
    void openConversation(store);
  };

  /** Empties the page, then opens a new conversation of the same visitor. */
  const restart = () => {
    restartConversation(store);
  };

  return { restart, retryStart, sendCancelContactMessage, sendContactMessage, sendDefaultMessage };
}
