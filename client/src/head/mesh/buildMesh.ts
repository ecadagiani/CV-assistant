import type { Vector } from '../math.ts';
import type { MeshSource } from './headMesh.ts';

import { normalize } from '../math.ts';
import { openJaw } from './jaw.ts';

export type Facet = {
  /** The names of the corners, in the order of the points. */
  corners: readonly string[];
  /** Turned outward. */
  normal: Vector;
  points: readonly Vector[];
};

type Triangle = readonly [Vector, Vector, Vector];

/** The facets of both halves of a mesh, with the mouth opened from 0 (closed) to 1. */
export function buildMesh({ facets, vertices }: MeshSource, jawOpening = 0): Facet[] {
  function vertexOf(name: string): Vector {
    const vertex = vertices[name];
    if (!vertex) throw new Error(`the mesh has no vertex ${name}`);
    return vertex;
  }

  /** A vertex of the middle is its own mirror. */
  function mirrorOf(corner: string): string {
    if (corner.startsWith('-')) return corner.slice(1);
    return vertexOf(corner)[0] === 0 ? corner : `-${corner}`;
  }

  function pointOf(corner: string): Vector {
    const name = corner.replace('-', '');
    const [x, y, z] = openJaw(name, vertexOf(name), jawOpening);
    return corner === name ? [x, y, z] : [-x, y, z];
  }

  return facets
    .flatMap((line) => line.split(' | '))
    .flatMap((facet) => {
      const corners = facet.split(' ');
      const mirror = corners.map(mirrorOf).reverse(); // seen in a mirror, it would turn the other way
      const isOwnMirror = mirror.every((corner) => corners.includes(corner));
      return isOwnMirror ? [corners] : [corners, mirror];
    })
    .map((corners) => {
      const points = corners.map(pointOf);
      return { corners, normal: normalOf(points), points };
    });
}

/** Newell's method: it also holds for a facet that is not quite flat. */
function normalOf(points: readonly Vector[]): Vector {
  let [x, y, z] = [0, 0, 0];
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length] ?? point;
    x += (point[1] - next[1]) * (point[2] + next[2]);
    y += (point[2] - next[2]) * (point[0] + next[0]);
    z += (point[0] - next[0]) * (point[1] + next[1]);
  });
  return normalize([x, y, z]);
}

const distance = (a: Vector, b: Vector): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Cuts a facet into triangles. A facet of four corners is cut along its shorter diagonal. */
export function triangulate({ points }: Facet): Triangle[] {
  const [a, b, c, d] = points;
  if (a && b && c && d && points.length === 4 && distance(b, d) < distance(a, c)) {
    return [
      [b, c, d],
      [b, d, a],
    ];
  }
  const triangles: Triangle[] = [];
  for (let i = 2; i < points.length; i++) {
    const [previous, corner] = [points[i - 1], points[i]];
    if (a && previous && corner) triangles.push([a, previous, corner]);
  }
  return triangles;
}
