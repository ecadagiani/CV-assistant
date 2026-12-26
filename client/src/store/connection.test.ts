import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import {
  connectionPhaseState,
  connectionState,
  isOfflineState,
  isOpeningSlowState,
  isOpeningState,
} from './connection';

describe('connectionState', () => {
  it.each([
    ['opening', 'starting'],
    ['opening', 'joining'],
    ['open', 'open'],
    ['lost', 'lost'],
    ['failed', 'failed'],
  ] as const)('should be %s when the phase is %s', (expected, phase) => {
    const store = createStore();
    store.set(connectionPhaseState, phase);

    expect(store.get(connectionState)).toBe(expected);
  });

  it.each([
    ['slow', 'starting'],
    ['slow', 'joining'],
    ['open', 'open'],
  ] as const)('should be %s when the opening was slow and the phase is %s', (expected, phase) => {
    const store = createStore();
    store.set(connectionPhaseState, phase);
    store.set(isOpeningSlowState, true);

    expect(store.get(connectionState)).toBe(expected);
  });
});

describe('isOpeningState', () => {
  it.each([
    [true, 'starting'],
    [true, 'joining'],
    [false, 'open'],
    [false, 'lost'],
    [false, 'failed'],
  ] as const)('should be %s when the phase is %s', (expected, phase) => {
    const store = createStore();
    store.set(connectionPhaseState, phase);

    expect(store.get(isOpeningState)).toBe(expected);
  });

  it('should stay true when the opening is slow', () => {
    const store = createStore();
    store.set(isOpeningSlowState, true);

    expect(store.get(isOpeningState)).toBe(true);
  });
});

describe('isOfflineState', () => {
  it.each([
    [false, 'starting'],
    [false, 'joining'],
    [false, 'open'],
    [true, 'lost'],
    [true, 'failed'],
  ] as const)('should be %s when the phase is %s', (expected, phase) => {
    const store = createStore();
    store.set(connectionPhaseState, phase);

    expect(store.get(isOfflineState)).toBe(expected);
  });
});
