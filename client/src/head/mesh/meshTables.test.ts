import { describe, expect, it } from 'vitest';

import { buildMesh } from './buildMesh.ts';
import { HEAD } from './headMesh.ts';
import { buildMeshTables, FACET_KIND, kindOf } from './meshTables.ts';

describe('the tables of the mesh', () => {
  const { facets, headTriangleCount, triangleCount, triangles } = buildMeshTables();

  it('have a row for each opening of the mouth: closed, half open, open', () => {
    expect([facets.height, triangles.height]).toStrictEqual([3, 3]);
    expect(triangles.width).toBe(3 * triangleCount);
    expect(facets.data).toHaveLength(facets.width * facets.height * 4);
    expect(triangles.data).toHaveLength(triangles.width * triangles.height * 4);
  });

  it('put the triangles of the head before those of the neck', () => {
    const headFacetCount = buildMesh(HEAD).length;
    const facetOfTriangle = Array.from({ length: triangleCount }, (_, i) => triangles.data[i * 12 + 3] ?? 0);

    expect(facetOfTriangle.slice(0, headTriangleCount).every((facet) => facet < headFacetCount)).toBe(true);
    expect(facetOfTriangle.slice(headTriangleCount).every((facet) => facet >= headFacetCount)).toBe(true);
    expect(headTriangleCount).toBeLessThan(triangleCount);
  });

  it('number the facets under what a texel of 8 bits can hold', () => {
    expect(facets.width).toBeLessThan(256);
  });
});

describe('the kind of a facet', () => {
  it('is told by its corners', () => {
    expect(kindOf({ corners: ['LU', '-LU', '-C0', 'C0'] })).toBe(FACET_KIND.mouth);
    expect(kindOf({ corners: ['E5', 'E6', 'E2', 'E4', 'E3', 'E1'] })).toBe(FACET_KIND.eye);
    expect(kindOf({ corners: ['LD', '-LD', '-L2', 'L2'] })).toBe(FACET_KIND.lip);
    expect(kindOf({ corners: ['P1', 'P2', 'A0'] })).toBe(FACET_KIND.skin);
  });

  it('gives the head two eyes', () => {
    expect(buildMesh(HEAD).filter((facet) => kindOf(facet) === FACET_KIND.eye)).toHaveLength(2);
  });
});
