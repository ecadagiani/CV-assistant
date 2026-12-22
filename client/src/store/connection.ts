import type { Atom } from 'jotai';

import { atom } from 'jotai';

import { isServerSilentState } from './chat';

/** The last call of /api/start, which opens a conversation. */
export const startStatusState = atom<'answered' | 'failed' | 'pending'>('pending');

/** The socket: idle until its first connection succeeds or fails. */
export const socketStatusState = atom<'down' | 'idle' | 'up'>('idle');

/** opening: before the answer of /api/start; slow: after 8 s of it; failed: it answered an error; lost: the socket is down. */
export type Connection = 'failed' | 'lost' | 'open' | 'opening' | 'slow';

/** Between the answer of /api/start and the first connection of the socket, a tenth of a second, it is still opening. */
export const connectionState: Atom<Connection> = atom((get) => {
  const startStatus = get(startStatusState);
  const socketStatus = get(socketStatusState);
  if (startStatus === 'failed') return 'failed';
  if (socketStatus === 'down') return 'lost';
  if (startStatus === 'answered' && socketStatus === 'up') return 'open';
  return get(isServerSilentState) ? 'slow' : 'opening';
});
