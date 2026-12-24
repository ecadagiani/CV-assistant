import { describe, expect, it } from 'vitest';

import { withToggled } from './withToggled';

describe('withToggled', () => {
  it('should add an item that is out', () => {
    expect(withToggled(new Set(['a']), 'b')).toStrictEqual(new Set(['a', 'b']));
  });

  it('should take out an item that is in', () => {
    expect(withToggled(new Set(['a', 'b']), 'b')).toStrictEqual(new Set(['a']));
  });
});
