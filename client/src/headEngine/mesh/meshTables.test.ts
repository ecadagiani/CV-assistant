import { describe, expect, it } from 'vitest';

import { buildMeshTables, kindOf } from './meshTables';

describe('kindOf', () => {
  it.each([
    { corners: ['LU', '-LU', '-C0', 'C0'], kind: 1, name: 'the mouth' },
    { corners: ['E5', 'E6', 'E2', 'E4', 'E3', 'E1'], kind: 2, name: 'an eye' },
    { corners: ['LD', '-LD', '-L2', 'L2'], kind: 3, name: 'a lip' },
    { corners: ['G1', 'E5', 'E1'], kind: 0, name: 'the skin beside an eye' },
  ])('should be $kind when the facet is $name', ({ corners, kind }) => {
    expect(kindOf({ corners })).toBe(kind);
  });
});

describe('buildMeshTables', () => {
  it('should number the facets in 8 bits when the neck is added to the head', () => {
    expect(buildMeshTables().facets.width).toBeLessThan(256);
  });
});
