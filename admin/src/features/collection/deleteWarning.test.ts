import { describe, expect, it } from 'vitest';

import { deleteWarning } from './deleteWarning';

describe('deleteWarning', () => {
  it.each([
    [undefined, 'Do you really want to delete this document? This cannot be undone.'],
    ['Its logs go too.', 'Do you really want to delete this document? Its logs go too. This cannot be undone.'],
  ])('should warn about a deletion whose note is %j', (note, warning) => {
    expect(deleteWarning('this document', note)).toBe(warning);
  });
});
