/** Who the visitor is for the server: what it gave them, kept in the browser from one visit to the next. */
import { atom } from 'jotai';
import { atomWithDefault } from 'jotai/utils';

import { safeLocalStorage } from 'src/utils/safeLocalStorage';

import { isReadOnlyState } from './urlFlags';

type VisitorIdentity = { conversationId: null | string; userSecret: null | string };

/** Reads a saved value with or without its quotes. Past versions saved the text `null` when there was none. */
function parseSaved(text: null | string): null | string {
  const value = /^"?([\w-]+)"?$/.exec(text ?? '')?.[1];
  return value === undefined || value === 'null' ? null : value;
}

/** `#userSecret=`, in the links of the admin and of the contact email (`chatLink` of the contract). */
const readLinkedSecret = () => new URLSearchParams(window.location.hash.slice(1)).get('userSecret');

const initialIdentityState = atom((get): VisitorIdentity => {
  // only in read-only mode: a visitor who follows a link must never write under the secret of the person who sent it
  const linkedSecret = get(isReadOnlyState) ? readLinkedSecret() : null;
  if (linkedSecret) return { conversationId: null, userSecret: linkedSecret };
  return {
    conversationId: parseSaved(safeLocalStorage.getItem('conversationId')),
    userSecret: parseSaved(safeLocalStorage.getItem('userSecret')),
  };
});

/** An atom that saves each value it is given in the browser, unless the conversation is read-only. */
function savedAtom(key: keyof VisitorIdentity) {
  const valueState = atomWithDefault((get) => get(initialIdentityState)[key]);
  return atom(
    (get) => get(valueState),
    (get, set, value: null | string) => {
      set(valueState, value);
      if (get(isReadOnlyState)) return;
      if (value === null) safeLocalStorage.removeItem(key);
      else safeLocalStorage.setItem(key, JSON.stringify(value));
    },
  );
}

export const userSecretState = savedAtom('userSecret');

export const conversationIdState = savedAtom('conversationId');
