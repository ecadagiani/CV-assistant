import { atom, selector } from 'recoil';

import { RESPONSE_TYPE, USER_MESSAGE_TYPE } from 'src/constants';

export const messagesState = atom({
  default: [],
  key: 'MessagesState',
});

export const addMessageStateSelector = selector({
  get: ({ get }) => get(messagesState),
  key: 'AddMessageStateSelector',
  set: ({ set }, message) => {
    set(messagesState, (oldMessages) => {
      const existingIndex = oldMessages.findIndex((oldMessage) => oldMessage.id === message.id);
      if (existingIndex !== -1) {
        return [...oldMessages.slice(0, existingIndex), message, ...oldMessages.slice(existingIndex + 1)];
      }
      return [...oldMessages, message];
    });
  },
});

export const messageStateWithContent = selector({
  get: ({ get }) => {
    const messages = get(messagesState);
    return messages.filter((message) => !!message.content);
  },
  key: 'MessageStateWithContent',
});

export const lastMessageState = selector({
  get: ({ get }) => {
    const messages = get(messagesState);
    return messages[messages.length - 1];
  },
  key: 'LastMessageState',
});

export const botMessageLengthState = selector({
  get: ({ get }) => {
    const messages = get(messagesState);
    return messages.filter((message) => message.type !== RESPONSE_TYPE.USER_MESSAGE).length;
  },
  key: 'botMessageLengthState',
});

export const isChatJustOpenedState = selector({
  get: ({ get }) => {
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
  },
  key: 'isChatJustOpenedState',
});
