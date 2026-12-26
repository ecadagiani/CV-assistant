import { describe, expect, it } from 'vitest';

import { buildMesh, triangulate } from './buildMesh';
import { HEAD, NECK } from './headMesh';

/** A0 and A1 are on the middle line, B1 is on the right. */
const VERTICES = { A0: [0, 0, 0], A1: [0, 1, 0], B1: [1, 0, 0] } as const;

describe('buildMesh', () => {
  it('should add the mirror of a facet when the facet is on one side', () => {
    const facets = buildMesh({ facets: ['A0 B1 A1'], vertices: VERTICES });

    expect(facets.map(({ corners }) => corners)).toStrictEqual([
      ['A0', 'B1', 'A1'],
      ['A1', '-B1', 'A0'],
    ]);
  });

  it('should add nothing when the facet is its own mirror', () => {
    const facets = buildMesh({ facets: ['A1 -B1 B1'], vertices: VERTICES });

    expect(facets.map(({ corners }) => corners)).toStrictEqual([['A1', '-B1', 'B1']]);
  });

  it('should turn both halves toward the reader when the corners go counterclockwise', () => {
    const facets = buildMesh({ facets: ['A0 B1 A1'], vertices: VERTICES });

    expect(facets.map(({ normal }) => normal)).toStrictEqual([
      [0, 0, 1],
      [0, 0, 1],
    ]);
  });

  it('should refuse a facet when one of its vertices does not exist', () => {
    expect(() => buildMesh({ facets: ['A0 B1 Z9'], vertices: VERTICES })).toThrow('the mesh has no vertex Z9');
  });

  it.each([
    { mesh: HEAD, name: 'head' },
    { mesh: NECK, name: 'neck' },
  ])('should leave no hole when it builds the $name', ({ mesh }) => {
    const edges = buildMesh(mesh).flatMap(({ corners }) => corners.map((to, i) => ({ from: corners.at(i - 1), to })));

    // in a closed mesh, two facets share each edge, and follow it in opposite ways
    const open = edges.filter(({ from, to }) => edges.filter((e) => e.from === to && e.to === from).length !== 1);

    expect(open).toStrictEqual([]);
  });
});

/** A diamond, taller than wide. */
const BOTTOM = [0, 0, 0] as const;
const RIGHT = [1, 2, 0] as const;
const TOP = [0, 4, 0] as const;
const LEFT = [-1, 2, 0] as const;

describe('triangulate', () => {
  it.each([
    { points: [BOTTOM, RIGHT, TOP, LEFT], start: 'bottom' },
    { points: [RIGHT, TOP, LEFT, BOTTOM], start: 'right' },
  ])('should cut a diamond along its shorter diagonal when it starts at the $start', ({ points }) => {
    expect(triangulate({ corners: ['a', 'b', 'c', 'd'], normal: [0, 0, 1], points })).toStrictEqual([
      [RIGHT, TOP, LEFT],
      [RIGHT, LEFT, BOTTOM],
    ]);
  });

  it('should give three triangles when a facet has five corners', () => {
    const facet = {
      corners: ['a', 'b', 'c', 'd', 'e'],
      normal: [0, 0, 1],
      points: [
        [0, 0, 0],
        [2, 0, 0],
        [3, 2, 0],
        [1, 3, 0],
        [-1, 2, 0],
      ],
    } as const;

    expect(triangulate(facet)).toHaveLength(3);
  });
});
