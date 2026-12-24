import { describe, expect, it } from 'vitest';

import { dropTableStart } from './dropTableStart';

describe('dropTableStart', () => {
  it.each(['The boats:\n\n|', 'The boats:\n\n| Boat | Sails |', 'The boats:\n\n| Boat | Sails |\n|---|--:|\n'])(
    'should remove the table from %j, which has no row yet',
    (text) => {
      expect(dropTableStart(text)).toBe('The boats:\n');
    },
  );

  it.each(['The boats:\n\n| Boat | Sails |\n|---|--:|\n| r', '| Boat |\n|---|\n| red |\n\nThey are out.'])(
    'should keep %j as it is',
    (text) => {
      expect(dropTableStart(text)).toBe(text);
    },
  );
});
