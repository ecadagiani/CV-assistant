import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { showSuggestedRepliesAction, suggestedRepliesState } from './suggestedReplies';

describe('showSuggestedRepliesAction', () => {
  it('should give each button an id of its own, even when two of them are the same', () => {
    const store = createStore();

    store.set(showSuggestedRepliesAction, [{ text: 'Skills' }, { text: 'Skills' }]);

    const [first, second] = store.get(suggestedRepliesState);
    expect(first?.id).not.toBe(second?.id);
  });
});
