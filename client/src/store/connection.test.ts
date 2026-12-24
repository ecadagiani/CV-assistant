import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import {
  connectionPhaseState,
  connectionState,
  isOfflineState,
  isOpeningSlowState,
  isOpeningState,
} from './connection.ts';

describe('connectionState', () => {
  it.each([
    ['opening', 'starting', false],
    ['slow', 'starting', true],
    // the server has not greeted the visitor yet
    ['opening', 'joining', false],
    ['slow', 'joining', true],
    // however long the opening lasted
    ['open', 'open', true],
    ['lost', 'lost', true],
    ['failed', 'failed', true],
  ] as const)('is %s in the phase %s, after a long opening: %s', (expected, phase, isSlow) => {
    const store = createStore();
    store.set(connectionPhaseState, phase);
    store.set(isOpeningSlowState, isSlow);

    expect(store.get(connectionState)).toBe(expected);
    expect(store.get(isOpeningState)).toBe(expected === 'opening' || expected === 'slow');
    expect(store.get(isOfflineState)).toBe(expected === 'failed' || expected === 'lost');
  });
});
