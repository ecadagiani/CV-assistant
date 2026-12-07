import { atom } from 'jotai';
import { atomWithReset } from 'jotai/utils';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

export const messagesState = atomWithReset([]);

/** Write-only: adds a message, or replaces the message with the same id */
export const addMessageState = atom(null, (get, set, message) => {
  set(messagesState, (oldMessages) => {
    const existingIndex = oldMessages.findIndex((oldMessage) => oldMessage.id === message.id);
    if (existingIndex !== -1) {
      return [...oldMessages.slice(0, existingIndex), message, ...oldMessages.slice(existingIndex + 1)];
    }
    return [...oldMessages, message];
  });
});

export const messageStateWithContent = atom((get) => {
  const messages = get(messagesState);
  return messages.filter((message) => !!message.content);
});

export const lastMessageState = atom((get) => {
  const messages = get(messagesState);
  return messages[messages.length - 1];
});

export const botMessageLengthState = atom((get) => {
  const messages = get(messagesState);
  return messages.filter((message) => message.type !== RESPONSE_TYPE.USER_MESSAGE).length;
});

export const isChatJustOpenedState = atom((get) => {
  const messages = get(messagesState);
  const lastMessage = messages[messages.length - 1];
  // if the last message is a user initiate message, the chat just opened
  if (lastMessage?.type === RESPONSE_TYPE.USER_MESSAGE && lastMessage?.content?.type === USER_MESSAGE_TYPE.INITIATE) {
    return true;
  }
  // if user haven't sent any message yet, the chat just opened
  const userMessage = messages.find((message) => message.type === RESPONSE_TYPE.USER_MESSAGE);
  if (!userMessage) {
    return true;
  }
  return false;
});
