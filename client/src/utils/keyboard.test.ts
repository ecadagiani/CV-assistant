import { describe, expect, it } from 'vitest';

import { isComposing } from './keyboard.ts';

describe('isComposing', () => {
  it('knows a key of a composition, in Safari too, which says that it is over with its last Enter', () => {
    expect(isComposing(new KeyboardEvent('keydown', { key: 'Enter' }))).toBe(false);
    expect(isComposing(new KeyboardEvent('keydown', { isComposing: true, key: 'Enter' }))).toBe(true);
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the only sign that Safari gives
    expect(isComposing(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229 }))).toBe(true);
  });
});
