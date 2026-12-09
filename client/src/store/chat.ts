import type { createStore } from 'jotai';

import { atom } from 'jotai';
import { atomWithDefault, RESET } from 'jotai/utils';

/** The Jotai store of the app, as the socket handlers receive it. */
export type AppStore = ReturnType<typeof createStore>;

export const isChatLoaderVisibleState = atom(true); // true to wait for the first message

export const isInputDisabledState = atom(true); // true to wait for the first message

/**
 * Reads a flag of the query string, such as `?incognito=true`.
 * Gives true when the value parses as JSON to a truthy value (`true`, `1`), and false when the parameter is absent,
 * parses to a falsy value (`false`, `0`), or is not JSON (`yes`, `on`).
 */
function readQueryStringFlag(key: string): boolean {
  const queryStringValue = new URLSearchParams(window.location.search).get(key);
  if (!queryStringValue) return false;
  try {
    return Boolean(JSON.parse(queryStringValue));
  } catch {
    return false;
  }
}

export const showAllConversationsState = atomWithDefault(() => readQueryStringFlag('allConversations'));

export const incognitoState = atomWithDefault(() => readQueryStringFlag('incognito'));

/**
 * Reads the initial value of a chat id: from the query string when it names a user or a conversation
 * (and saves it to local storage), otherwise from local storage.
 * `key` is the query string parameter and the local storage key.
 */
function readInitialChatId(key: 'conversationId' | 'userId'): null | string {
  const urlParams = new URLSearchParams(window.location.search);
  const incognitoMode = readQueryStringFlag('incognito');
  // if we have query string, use it
  if (urlParams.get('userId') || urlParams.get('conversationId')) {
    const queryValue = urlParams.get(key);
    if (queryValue) {
      // if userId is in query string
      try {
        // Typed as the string an id is meant to be: the value is whatever JSON the URL holds
        const value = JSON.parse(queryValue) as string;
        if (!incognitoMode) localStorage.setItem(key, JSON.stringify(value)); // save to local storage
        return value;
      } catch {
        /* empty */
      }
    } else if (!incognitoMode) {
      // if userId is not in query string remove from local storage
      localStorage.removeItem(key);
    }
    return null;
  }

  // if no query string, get local storage key value
  const storedValue = localStorage.getItem(key);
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
 * except in incognito mode. RESET sets it back to null. Takes a value or RESET, not an updater function.
 */
function chatIdAtom(key: 'conversationId' | 'userId') {
  const valueAtom = atomWithDefault(() => readInitialChatId(key));
  return atom(
    (get) => get(valueAtom),
    (get, set, newValue: null | string | typeof RESET) => {
      const value = newValue === RESET ? null : newValue;
      set(valueAtom, value);
      if (!get(incognitoState)) localStorage.setItem(key, JSON.stringify(value));
    },
  );
}

export const userIdState = chatIdAtom('userId');

export const conversationIdState = chatIdAtom('conversationId');
