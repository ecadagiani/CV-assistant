import { describe, expect, it } from 'vitest';

import { validObjectId } from './objectId.ts';

describe('validObjectId', () => {
  it('returns the string of an ObjectId, in either case', () => {
    expect(validObjectId('6b1973ee94ef91f07689ea6c')).toBe('6b1973ee94ef91f07689ea6c');
    expect(validObjectId('6B1973EE94EF91F07689EA6C')).toBe('6B1973EE94EF91F07689EA6C');
  });

  it.each([
    ['an operator object', { $ne: null }],
    ['a 12-character string', 'aaaaaaaaaaaa'],
    ['a malformed string', 'abc'],
    ['24 characters that are not all hexadecimal', '6b1973ee94ef91f07689ea6z'],
    ['an ObjectId with a trailing line break', '6b1973ee94ef91f07689ea6c\n'],
    ['a number', 123],
    ['an array', ['6b1973ee94ef91f07689ea6c']],
    ['undefined', undefined],
    ['null', null],
  ])('returns undefined for %s', (_case, value) => {
    expect(validObjectId(value)).toBeUndefined();
  });
});
