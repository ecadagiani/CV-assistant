import type { Matrix, Vector } from '../math.ts';
import type { Facet } from '../mesh/buildMesh.ts';

import { clamp, dot, rotate } from '../math.ts';
import { FACET_KIND, kindOf } from '../mesh/meshTables.ts';
import { TO_LIGHT } from '../viewpoint.ts';

const EYE_SHADE = 0.2;

export type FlatFacet = {
  /** From the back to the front. */
  depth: number;
  /** From 0 to 1. */
  light: number;
  outline: readonly Vector[];
};

/** The facets that face the visitor, the furthest one first: each one is painted over those behind it. */
export function visibleFacets(facets: readonly Facet[], pose: Matrix): FlatFacet[] {
  return facets
    .map((facet) => {
      const normal = rotate(pose, facet.normal);
      const outline = facet.points.map((point) => rotate(pose, point));
      const light = clamp(0.06 + 0.16 * normal[2] + 0.95 * Math.max(0, dot(normal, TO_LIGHT)), 0, 1);
      return {
        depth: outline.reduce((sum, point) => sum + point[2], 0) / outline.length,
        isVisible: normal[2] > 0,
        light: kindOf(facet) === FACET_KIND.eye ? light * EYE_SHADE : light,
        outline,
      };
    })
    .filter(({ isVisible }) => isVisible)
    .sort((a, b) => a.depth - b.depth);
}
