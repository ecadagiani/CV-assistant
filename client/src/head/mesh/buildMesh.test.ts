import { describe, expect, it } from 'vitest';

import type { Vector } from '../math.ts';
import type { Facet } from './buildMesh.ts';

import { dot } from '../math.ts';
import { buildMesh, triangulate } from './buildMesh.ts';
import { HEAD, NECK } from './headMesh.ts';

const edgesOf = ({ corners }: Facet) => corners.map((corner, i) => [corner, corners[(i + 1) % corners.length]]);

/** Six times the volume of the pyramid between the origin and a triangle: negative when the triangle looks inward. */
const volume = ([a, b, c]: readonly [Vector, Vector, Vector]) =>
  dot(a, [b[1] * c[2] - b[2] * c[1], b[2] * c[0] - b[0] * c[2], b[0] * c[1] - b[1] * c[0]]);

describe.each([
  ['the head, mouth closed', buildMesh(HEAD)],
  ['the head, mouth half open', buildMesh(HEAD, 0.5)],
  ['the head, mouth open', buildMesh(HEAD, 1)],
  ['the neck', buildMesh(NECK)],
])('%s', (_, facets) => {
  it('is closed: each edge is shared by two facets, which follow it in opposite ways', () => {
    const edges = facets.flatMap(edgesOf).map((edge) => edge.join(' '));

    expect(new Set(edges).size).toBe(edges.length);

    const alone = facets.flatMap(edgesOf).filter(([from, to]) => !edges.includes(`${to} ${from}`));

    expect(alone).toStrictEqual([]);
  });

  it('is turned outward', () => {
    expect(facets.flatMap(triangulate).reduce((sum, triangle) => sum + volume(triangle), 0)).toBeGreaterThan(0);
  });

  it('is the same on both sides', () => {
    const key = ([x, y, z]: Vector) => [x, y, z].map((value) => (value + 0).toFixed(5)).join(' ');
    const points = new Set(facets.flatMap(({ points }) => points.map(key)));
    const mirrored = new Set(facets.flatMap(({ points }) => points.map(([x, y, z]) => key([0 - x, y, z]))));

    expect(mirrored).toStrictEqual(points);
  });
});

describe('triangulate', () => {
  it('cuts a facet of four corners along its shorter diagonal', () => {
    const corners = ['a', 'b', 'c', 'd'];
    const points: Vector[] = [
      [0, 0, 0],
      [1, 2, 0],
      [0, 4, 0],
      [-1, 2, 0],
    ];
    const [a, b, c, d] = points;

    expect(triangulate({ corners, normal: [0, 0, 1], points })).toStrictEqual([
      [b, c, d],
      [b, d, a],
    ]);
  });
});

describe('the jaw', () => {
  it('goes down with the chin when the mouth opens, and leaves the crown where it is', () => {
    const heights = (opening: number) => {
      const corners = buildMesh(HEAD, opening).flatMap(({ corners, points }) =>
        corners.map((corner, i) => [corner, points[i]?.[1] ?? 0] as const),
      );
      return new Map(corners);
    };
    const [closed, open] = [heights(0), heights(1)];

    expect(open.get('H1')).toBeLessThan((closed.get('H1') ?? 0) - 0.1);
    expect(open.get('P1')).toBe(closed.get('P1'));
  });
});
