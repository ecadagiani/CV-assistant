import { atom, DefaultValue } from 'recoil';

import { queryStringInitEffect } from 'src/utils/recoilEffect';

export const isChatLoaderVisibleState = atom({
  default: true, // true to wait for the first message
  key: 'isChatLoaderVisibleState',
});

export const isInputDisabledState = atom({
  default: true, // true to wait for the first message
  key: 'isInputDisabledState',
});

export const showAllConversationsState = atom({
  default: false,
  effects_UNSTABLE: [queryStringInitEffect('allConversations')],
  key: 'ShowAllConversationsState',
});

export const incognitoState = atom({
  default: false,
  effects_UNSTABLE: [queryStringInitEffect('incognito')],
  key: 'IncognitoState',
});

function chatIdEffect(key) {
  return ({ getPromise, onSet, setSelf }) => {
    onSet(async (newValue) => {
      const incognitoMode = await getPromise(incognitoState);
      if (incognitoMode) return;

      if (newValue instanceof DefaultValue) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify(newValue));
      }
    });

    const urlParams = new URLSearchParams(window.location.search);
    const incognitoMode = urlParams.get('incognito');
    // if we have query string, use it
    if (urlParams.get('userId') || urlParams.get('conversationId')) {
      if (urlParams.get(key)) {
        // if userId is in query string
        try {
          const value = JSON.parse(urlParams.get(key));
          setSelf(value);
          if (!incognitoMode) localStorage.setItem(key, JSON.stringify(value)); // save to local storage
        } catch (error) {
          /* empty */
        }
      } else if (!incognitoMode) {
        // if userId is not in query string remove from local storage
        localStorage.removeItem(key);
      }
      return;
    }

    // if no query string, get local storage key value
    if (localStorage.getItem(key)) {
      try {
        const value = JSON.parse(localStorage.getItem(key));
        setSelf(value);
      } catch (error) {
        /* empty */
      }
    }
  };
}

export const userIdState = atom({
  default: null,
  effects_UNSTABLE: [chatIdEffect('userId')],
  key: 'UserIdState',
});

export const conversationIdState = atom({
  default: null,
  effects_UNSTABLE: [chatIdEffect('conversationId')],
  key: 'ConversationIdState',
});
