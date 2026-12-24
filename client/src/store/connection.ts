import type { Atom } from 'jotai';

import { atom } from 'jotai';

/**
 * Where the conversation is with the server:
 * - `starting`: /api/start has not answered yet
 * - `joining`: the socket has the ids, but the server takes no message yet
 * - `open`
 * - `lost`: the socket is down, and connects again by itself
 * - `failed`: the server refused, and only another try can open the conversation
 */
export const connectionPhaseState = atom<'failed' | 'joining' | 'lost' | 'open' | 'starting'>('starting');

/** Whether the conversation takes too long to open. */
export const isOpeningSlowState = atom(false);

/** What the page says of the connection: not the steps of an opening, but whether it is slow. */
export type Connection = 'failed' | 'lost' | 'open' | 'opening' | 'slow';

export const connectionState: Atom<Connection> = atom((get) => {
  const phase = get(connectionPhaseState);
  if (phase !== 'starting' && phase !== 'joining') return phase;
  return get(isOpeningSlowState) ? 'slow' : 'opening';
});

export const isOpeningState = atom((get) => {
  const connection = get(connectionState);
  return connection === 'opening' || connection === 'slow';
});

/** Whether nothing can reach the server for now. */
export const isOfflineState = atom((get) => {
  const connection = get(connectionState);
  return connection === 'failed' || connection === 'lost';
});
