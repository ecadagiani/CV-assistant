import { describe, expect, it } from 'vitest';

import { visibleFacets } from './flatFacets';

const UPRIGHT = [1, 0, 0, 0, 1, 0, 0, 0, 1] as const;
const POINTS = [
  [0, 0, 0],
  [1, 0, 0],
  [0, 1, 0],
] as const;
const SKIN = { corners: ['P1', 'P2', 'A0'], normal: [0, 0, 1], points: POINTS } as const;

describe('visibleFacets', () => {
  it('should leave a facet out when it looks away from the visitor', () => {
    expect(visibleFacets([{ ...SKIN, normal: [0, 0, -1] }], UPRIGHT)).toStrictEqual([]);
  });

  it('should start with the furthest facet when one hides another', () => {
    const near = { ...SKIN, points: [[0, 0, 0.5]] } as const;
    const far = { ...SKIN, points: [[0, 0, -0.5]] } as const;

    const facets = visibleFacets([near, far], UPRIGHT);

    expect(facets.map(({ depth }) => depth)).toStrictEqual([-0.5, 0.5]);
  });

  it.each([
    { corners: SKIN.corners, light: 0.88, name: 'a cheek on the left', normal: [-0.8, 0, 0.6] },
    { corners: SKIN.corners, light: 0.72, name: 'a cheek in front', normal: [0, 0, 1] },
    { corners: SKIN.corners, light: 0.16, name: 'a cheek on the right', normal: [0.8, 0, 0.6] },
    { corners: ['E1', 'E2', 'E3'], light: 0.14, name: 'an eye in front', normal: [0, 0, 1] },
  ] as const)('should give a light of $light when the facet is $name', ({ corners, light, normal }) => {
    const [facet] = visibleFacets([{ corners, normal, points: POINTS }], UPRIGHT);

    expect(facet?.light).toBeCloseTo(light);
  });
});
