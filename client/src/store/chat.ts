import type { createStore } from 'jotai';

import { atom } from 'jotai';
import { atomWithDefault } from 'jotai/utils';

import { safeLocalStorage } from 'src/utils/safeLocalStorage';

import { connectionPhaseState } from './connection';
import { lastMessageState, waitingMessageState } from './messages';

/** The Jotai store of the app, as the socket handlers receive it. */
export type AppStore = ReturnType<typeof createStore>;

/**
 * The answer to the last message of the visitor: pending until it is whole, missing once the server has been silent for
 * too long (see useWatchServerSilence). A missing one can still come.
 */
export const answerState = atom<'missing' | 'none' | 'pending'>('none');

/**
 * Whether the visitor must wait before they send: a message of theirs is still to leave, or its answer to come. Not for
 * an answer whose connection is lost: they can ask something else meanwhile.
 */
export const isChatWaitingState = atom(
  (get) =>
    get(waitingMessageState) !== null || (get(answerState) === 'pending' && get(connectionPhaseState) !== 'lost'),
);

const streamedMessageIdState = atom<null | string>(null);

/**
 * The id of the answer whose text is being written, from its first visible character to its last one, or null. A stream
 * can stop without its last piece: its message is then no longer the last one, or no longer awaited.
 */
export const streamingMessageIdState = atom(
  (get) => {
    const id = get(streamedMessageIdState);
    return get(answerState) === 'pending' && id === get(lastMessageState)?.id ? id : null;
  },
  (_get, set, id: null | string) => {
    set(streamedMessageIdState, id);
  },
);

/**
 * Whether something is on its way: a message of the visitor, its answer, or the end of it. A text being written shows
 * its own progress, and nothing comes as long as the conversation does not open.
 */
export const isChatLoaderVisibleState = atom(
  (get) =>
    (get(waitingMessageState) !== null || get(answerState) === 'pending') &&
    get(connectionPhaseState) !== 'failed' &&
    get(streamingMessageIdState) === null,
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
 * except in incognito mode. Takes a value, not an updater function.
 * Where the storage is not usable, the id lives in the atom alone, until the page is closed.
 */
function chatIdAtom(key: 'conversationId' | 'userId') {
  const valueAtom = atomWithDefault(() => readInitialChatId(key));
  return atom(
    (get) => get(valueAtom),
    (get, set, value: null | string) => {
      set(valueAtom, value);
      if (!get(incognitoState)) safeLocalStorage.setItem(key, JSON.stringify(value));
    },
  );
}

export const userIdState = chatIdAtom('userId');

export const conversationIdState = chatIdAtom('conversationId');
