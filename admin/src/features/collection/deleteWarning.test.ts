import { describe, expect, it } from 'vitest';

import { deleteWarning } from './deleteWarning';

describe('deleteWarning', () => {
  it.each([
    [undefined, 'Do you really want to delete 2 selected bans? This cannot be undone.'],
    ['Their logs go too.', 'Do you really want to delete 2 selected bans? Their logs go too. This cannot be undone.'],
  ])('should warn about a deletion whose note is %j', (note, warning) => {
    expect(deleteWarning('2 selected bans', note)).toBe(warning);
  });
});
