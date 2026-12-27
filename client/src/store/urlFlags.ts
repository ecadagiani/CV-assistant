import { atomWithDefault } from 'jotai/utils';

const OFF_VALUES = new Set(['', '0', 'false', 'no', 'null', 'off']);

/**
 * Off when the value is empty or one of OFF_VALUES. Any other value turns the flag on, so that a mistyped one, such as
 * `?incognito=ture`, stays read-only.
 */
export function readUrlFlag(search: string, name: string): boolean {
  const value = new URLSearchParams(search).get(name);
  return value !== null && !OFF_VALUES.has(value.trim().toLowerCase());
}

/** `?incognito=true`: the conversation is read-only. Nothing is sent, and the browser saves neither its id nor its secret. */
export const isReadOnlyState = atomWithDefault(() => readUrlFlag(window.location.search, 'incognito'));

/** `?allConversations=true`: the page shows every conversation of the visitor, not only the last one. */
export const showAllConversationsState = atomWithDefault(() => readUrlFlag(window.location.search, 'allConversations'));
