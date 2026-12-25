/** Who the visitor is for the server: the ids it gave them, kept in the browser from one visit to the next. */
import { atom } from 'jotai';
import { atomWithDefault } from 'jotai/utils';

import { safeLocalStorage } from 'src/utils/safeLocalStorage';

import { isReadOnlyState } from './urlFlags';

type VisitorIds = { conversationId: null | string; userId: null | string };

/** Reads an id with or without its quotes. Past versions saved the text `null` when there was none. */
function parseId(text: null | string): null | string {
  const id = /^"?([\w-]+)"?$/.exec(text ?? '')?.[1];
  return id === undefined || id === 'null' ? null : id;
}

/** When the link holds either id, both come from it: a user never gets the conversation of another. */
export function chooseIds(search: string, saved: VisitorIds): VisitorIds {
  const params = new URLSearchParams(search);
  const linked = { conversationId: parseId(params.get('conversationId')), userId: parseId(params.get('userId')) };
  if (linked.conversationId ?? linked.userId) return linked;
  return { conversationId: parseId(saved.conversationId), userId: parseId(saved.userId) };
}

const initialIdsState = atom(() =>
  chooseIds(window.location.search, {
    conversationId: safeLocalStorage.getItem('conversationId'),
    userId: safeLocalStorage.getItem('userId'),
  }),
);

/** An atom that saves each id it is given in the browser, unless the conversation is read-only. */
function savedIdAtom(key: keyof VisitorIds) {
  const idState = atomWithDefault((get) => get(initialIdsState)[key]);
  return atom(
    (get) => get(idState),
    (get, set, id: null | string) => {
      set(idState, id);
      if (get(isReadOnlyState)) return;
      if (id === null) safeLocalStorage.removeItem(key);
      else safeLocalStorage.setItem(key, JSON.stringify(id));
    },
  );
}

export const userIdState = savedIdAtom('userId');

export const conversationIdState = savedIdAtom('conversationId');
