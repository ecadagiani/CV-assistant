import { atom } from 'jotai';
import { atomWithDefault, RESET } from 'jotai/utils';

export const isChatLoaderVisibleState = atom(true); // true to wait for the first message

export const isInputDisabledState = atom(true); // true to wait for the first message

/**
 * Reads a flag of the query string, such as `?incognito=true`.
 * @param {string} key - The name of the query string parameter.
 * @returns {*} - The parsed JSON value, or false when the parameter is absent.
 * @throws {SyntaxError} - When the value is not JSON, such as `?incognito=yes`.
 */
function readQueryStringFlag(key) {
  const queryStringValue = new URLSearchParams(window.location.search).get(key);
  return queryStringValue ? JSON.parse(queryStringValue) : false;
}

export const showAllConversationsState = atomWithDefault(() => readQueryStringFlag('allConversations'));

export const incognitoState = atomWithDefault(() => readQueryStringFlag('incognito'));

/**
 * Reads the initial value of a chat id: from the query string when it names a user or a conversation
 * (and saves it to local storage), otherwise from local storage.
 * @param {string} key - The query string parameter and local storage key: userId or conversationId.
 * @returns {string|null} - The id, or null.
 */
function readInitialChatId(key) {
  const urlParams = new URLSearchParams(window.location.search);
  const incognitoMode = urlParams.get('incognito');
  // if we have query string, use it
  if (urlParams.get('userId') || urlParams.get('conversationId')) {
    if (urlParams.get(key)) {
      // if userId is in query string
      try {
        const value = JSON.parse(urlParams.get(key));
        if (!incognitoMode) localStorage.setItem(key, JSON.stringify(value)); // save to local storage
        return value;
      } catch (error) {
        /* empty */
      }
    } else if (!incognitoMode) {
      // if userId is not in query string remove from local storage
      localStorage.removeItem(key);
    }
    return null;
  }

  // if no query string, get local storage key value
  if (localStorage.getItem(key)) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (error) {
      /* empty */
    }
  }
  return null;
}

/**
 * Creates the atom of a chat id, initialized by readInitialChatId and saved to local storage on every set,
 * except in incognito mode. RESET sets it back to null. Takes a value or RESET, not an updater function.
 * @param {string} key - The query string parameter and local storage key: userId or conversationId.
 * @returns {import('jotai').WritableAtom} - The atom.
 */
function chatIdAtom(key) {
  const valueAtom = atomWithDefault(() => readInitialChatId(key));
  return atom(
    (get) => get(valueAtom),
    (get, set, newValue) => {
      const value = newValue === RESET ? null : newValue;
      set(valueAtom, value);
      if (!get(incognitoState)) localStorage.setItem(key, JSON.stringify(value));
    },
  );
}

export const userIdState = chatIdAtom('userId');

export const conversationIdState = chatIdAtom('conversationId');
