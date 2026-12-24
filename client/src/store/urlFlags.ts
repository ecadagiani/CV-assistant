import { atomWithDefault } from 'jotai/utils';

/** Compared trimmed and lowercased. */
const OFF_VALUES = new Set(['', '0', 'false', 'no', 'null', 'off']);

/** Any other value turns the flag on, so that a mistyped `?incognito=` link stays read-only. */
export function readUrlFlag(search: string, name: string): boolean {
  const value = new URLSearchParams(search).get(name);
  return value !== null && !OFF_VALUES.has(value.trim().toLowerCase());
}

/** `?incognito`: the conversation is only read. Nothing is sent, and nothing is saved in the browser. */
export const isReadOnlyState = atomWithDefault(() => readUrlFlag(window.location.search, 'incognito'));

/** `?allConversations`: the page shows every conversation of the visitor, not only the last one. */
export const showAllConversationsState = atomWithDefault(() => readUrlFlag(window.location.search, 'allConversations'));
