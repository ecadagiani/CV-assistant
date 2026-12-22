import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { isServerSilentState } from './chat.ts';
import { connectionState, socketStatusState, startStatusState } from './connection.ts';

describe('connectionState', () => {
  it.each([
    ['opening', 'pending', 'idle', false],
    ['slow', 'pending', 'idle', true],
    ['opening', 'answered', 'idle', false],
    ['open', 'answered', 'up', false],
    // the silence of an answer says nothing of the connection
    ['open', 'answered', 'up', true],
    ['lost', 'answered', 'down', false],
    ['failed', 'failed', 'idle', false],
    // a restart: the socket of the previous conversation is still there
    ['opening', 'pending', 'up', false],
    ['failed', 'failed', 'up', false],
  ] as const)(
    'is %s when the start is %s, the socket %s, the server silent: %s',
    (expected, start, socket, isSilent) => {
      const store = createStore();
      store.set(startStatusState, start);
      store.set(socketStatusState, socket);
      store.set(isServerSilentState, isSilent);

      expect(store.get(connectionState)).toBe(expected);
    },
  );
});
