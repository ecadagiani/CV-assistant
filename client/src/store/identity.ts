/** Who the visitor is for the server: the ids it gave them, kept in the browser from one visit to the next. */
import { atom } from 'jotai';
import { atomWithDefault } from 'jotai/utils';

import { safeLocalStorage } from 'src/utils/safeLocalStorage';

import { isReadOnlyState, readUrlFlag } from './urlFlags';

/**
 * Reads the initial value of a chat id: from the query string when it names a user or a conversation
 * (and saves it to local storage), otherwise from local storage.
 * `key` is the query string parameter and the local storage key.
 */
function readInitialChatId(key: 'conversationId' | 'userId'): null | string {
  const urlParams = new URLSearchParams(window.location.search);
  const incognitoMode = readUrlFlag(window.location.search, 'incognito');
  // if we have query string, use it
  if (urlParams.get('userId') || urlParams.get('conversationId')) {
    const queryValue = urlParams.get(key);
    if (queryValue) {
      // if userId is in query string
      try {
        // Typed as the string an id is meant to be: the value is whatever JSON the URL holds
        const value = JSON.parse(queryValue) as string;
        if (!incognitoMode) safeLocalStorage.setItem(key, JSON.stringify(value)); // save to local storage
        return value;
      } catch {
        /* empty */
      }
    } else if (!incognitoMode) {
      // if userId is not in query string remove from local storage
      safeLocalStorage.removeItem(key);
    }
    return null;
  }

  // if no query string, get local storage key value
  const storedValue = safeLocalStorage.getItem(key);
  if (storedValue) {
    try {
      // Written by chatIdAtom below, as a JSON string or null
      return JSON.parse(storedValue) as null | string;
    } catch {
      /* empty */
    }
  }
  return null;
}

/**
 * Creates the atom of a chat id, initialized by readInitialChatId and saved to local storage on every set,
 * except in incognito mode. Takes a value, not an updater function.
 * Where the storage is not usable, the id lives in the atom alone, until the page is closed.
 */
function chatIdAtom(key: 'conversationId' | 'userId') {
  const valueAtom = atomWithDefault(() => readInitialChatId(key));
  return atom(
    (get) => get(valueAtom),
    (get, set, value: null | string) => {
      set(valueAtom, value);
      if (!get(isReadOnlyState)) safeLocalStorage.setItem(key, JSON.stringify(value));
    },
  );
}

export const userIdState = chatIdAtom('userId');

export const conversationIdState = chatIdAtom('conversationId');
