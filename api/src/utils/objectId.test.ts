import { describe, expect, it } from 'vitest';

import { validObjectId } from './objectId.ts';

describe('validObjectId', () => {
  it.each(['6b1973ee94ef91f07689ea6c', '6B1973EE94EF91F07689EA6C'])('should return the id when it is %s', (id) => {
    expect(validObjectId(id)).toBe(id);
  });

  it.each([
    ['a query operator', { $ne: null }],
    ['a string of 12 characters', 'aaaaaaaaaaaa'],
    ['a short string', 'abc'],
    ['24 characters that are not all hexadecimal', '6b1973ee94ef91f07689ea6z'],
    ['an id followed by a line break', '6b1973ee94ef91f07689ea6c\n'],
    ['a number', 123],
    ['an array', ['6b1973ee94ef91f07689ea6c']],
    ['undefined', undefined],
    ['null', null],
  ])('should return undefined when the value is %s', (_case, value) => {
    expect(validObjectId(value)).toBeUndefined();
  });
});
