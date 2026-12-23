import type { Atom } from 'jotai';

import { atom } from 'jotai';

/**
 * Where the conversation is with the server. starting: /api/start has not answered; joining: the socket has its ids, and
 * the server does not take the messages of the visitor yet; open: it does; lost: the socket is down, and connects again
 * by itself; failed: /api/start or the server refused, and only another try can open the conversation.
 */
export const connectionPhaseState = atom<'failed' | 'joining' | 'lost' | 'open' | 'starting'>('starting');

/** Whether the last opening has lasted more than DISABLED_INPUT_TIMEOUT ms. */
export const isOpeningSlowState = atom(false);

/**
 * What the page shows of the connection: `starting` and `joining` both show as `opening`, then as `slow` once they last
 * more than DISABLED_INPUT_TIMEOUT.
 */
export type Connection = 'failed' | 'lost' | 'open' | 'opening' | 'slow';

export const connectionState: Atom<Connection> = atom((get) => {
  const phase = get(connectionPhaseState);
  if (phase !== 'starting' && phase !== 'joining') return phase;
  return get(isOpeningSlowState) ? 'slow' : 'opening';
});

/** Whether the conversation is being opened, however long it takes. */
export const isOpeningState = atom((get) => {
  const connection = get(connectionState);
  return connection === 'opening' || connection === 'slow';
});

/** Whether nothing the visitor sends can reach the server for now. */
export const isOfflineState = atom((get) => {
  const connection = get(connectionState);
  return connection === 'failed' || connection === 'lost';
});
