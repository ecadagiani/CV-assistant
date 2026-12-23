import { describe, expect, it } from 'vitest';

import { rotation } from '../math.ts';
import { buildMesh } from '../mesh/buildMesh.ts';
import { HEAD } from '../mesh/headMesh.ts';
import { visibleFacets } from './flatFacets.ts';

const facing = rotation({ pitch: 0, roll: 0, yaw: 0 });

describe('the facets of the flat head', () => {
  const facets = visibleFacets(buildMesh(HEAD), facing);

  it('are those that face the visitor', () => {
    expect(facets.length).toBeGreaterThan(20);
    expect(facets.length).toBeLessThan(buildMesh(HEAD).length);
  });

  it('go from the back to the front', () => {
    const depths = facets.map(({ depth }) => depth);

    expect(depths).toStrictEqual(depths.toSorted((a, b) => a - b));
  });

  it('are lighter on the side of the light, on the left', () => {
    const average = (side: -1 | 1) => {
      const lights = facets.filter(({ outline }) => outline.every(([x]) => x * side > 0.2)).map(({ light }) => light);
      return lights.reduce((sum, light) => sum + light, 0) / lights.length;
    };

    expect(average(-1)).toBeGreaterThan(average(1) + 0.2);
  });
});
