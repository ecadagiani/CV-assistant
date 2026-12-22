import type { createStore } from 'jotai';

import { atom } from 'jotai';
import { atomWithDefault, RESET } from 'jotai/utils';

import { RESPONSE_TYPE } from 'src/constants';
import { safeLocalStorage } from 'src/utils/safeLocalStorage';

import { lastMessageState } from './messages';

/** The Jotai store of the app, as the socket handlers receive it. */
export type AppStore = ReturnType<typeof createStore>;

/**
 * Whether the server still owes an answer: from a message of the visitor, or the opening of the chat, to the first
 * `send_responses` without `keepWaiting`. The form and the buttons are disabled meanwhile, until a silence of
 * DISABLED_INPUT_TIMEOUT: the interface reads isChatWaitingState.
 */
export const isAnswerPendingState = atom(true);

/** Whether the server owes an answer and has sent nothing for DISABLED_INPUT_TIMEOUT ms: see useWatchServerSilence. */
export const isServerSilentState = atom(false);

/** Whether the chat waits for an answer: what disables the form and the buttons. */
export const isChatWaitingState = atom((get) => get(isAnswerPendingState) && !get(isServerSilentState));

/** The loader shows the wait until the answer streams: its growing text then shows the progress. */
export const isChatLoaderVisibleState = atom(
  (get) => get(isChatWaitingState) && get(lastMessageState)?.type !== RESPONSE_TYPE.LLM_RESPONSE,
);

/** The values that turn a flag of the query string off, compared trimmed and lowercased. */
const FLAG_OFF_VALUES = new Set(['', '0', 'false', 'no', 'null', 'off']);

/**
 * Reads a flag of the query string, such as `?incognito=true`.
 * Gives false when the parameter is absent or its value is empty, `false`, `0`, `null`, `no` or `off`
 * (trimmed, in any case), and true for any other value (`true`, `1`, `yes`, `on`, a typo): a value it does not
 * know turns the flag on, so that a mistyped incognito link keeps the page read-only.
 */
function readQueryStringFlag(key: string): boolean {
  const queryStringValue = new URLSearchParams(window.location.search).get(key);
  if (queryStringValue === null) return false;
  return !FLAG_OFF_VALUES.has(queryStringValue.trim().toLowerCase());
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
 * except in incognito mode. RESET sets it back to null. Takes a value or RESET, not an updater function.
 * Where the storage is not usable, the id lives in the atom alone, until the page is closed.
 */
function chatIdAtom(key: 'conversationId' | 'userId') {
  const valueAtom = atomWithDefault(() => readInitialChatId(key));
  return atom(
    (get) => get(valueAtom),
    (get, set, newValue: null | string | typeof RESET) => {
      const value = newValue === RESET ? null : newValue;
      set(valueAtom, value);
      if (!get(incognitoState)) safeLocalStorage.setItem(key, JSON.stringify(value));
    },
  );
}

export const userIdState = chatIdAtom('userId');

export const conversationIdState = chatIdAtom('conversationId');
