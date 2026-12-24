import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { repliesState, showRepliesState } from './replies';

describe('showRepliesState', () => {
  it('should give each button an id of its own, even when two of them are the same', () => {
    const store = createStore();

    store.set(showRepliesState, [{ text: 'Skills' }, { text: 'Skills' }]);

    const [first, second] = store.get(repliesState);
    expect(first?.id).not.toBe(second?.id);
  });
});
