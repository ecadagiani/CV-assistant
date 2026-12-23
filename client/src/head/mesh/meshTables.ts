/** The mesh as the shaders read it: tables of four numbers by texel, with one row for each opening of the mouth. */
import type { Facet } from './buildMesh.ts';

import { buildMesh, triangulate } from './buildMesh.ts';
import { HEAD, NECK } from './headMesh.ts';

/** What a facet is made of: the shaders draw the mouth and the lips in their own way, the flat head its eyes. */
export const FACET_KIND = { eye: 2, lip: 3, mouth: 1, skin: 0 } as const;

type FacetKind = (typeof FACET_KIND)[keyof typeof FACET_KIND];

/** The poses kept in the tables. The shaders mix two of them, and count on these three with the half in the middle. */
const JAW_OPENINGS = [0, 0.5, 1];

export type Table = { data: Float32Array; height: number; width: number };

type MeshTables = {
  /** A texel for each facet: its normal, its kind. */
  facets: Table;
  /** The triangles of the head come first, then those of the neck. */
  headTriangleCount: number;
  triangleCount: number;
  /** Three texels for each triangle: a corner, the number of the facet. */
  triangles: Table;
};

/** Told by the corners that only one kind of facet has. */
export function kindOf({ corners }: Pick<Facet, 'corners'>): FacetKind {
  const touches = (vertex: string) => corners.some((corner) => corner.endsWith(vertex));
  if (touches('C0')) return FACET_KIND.mouth;
  if (touches('E1') && touches('E2')) return FACET_KIND.eye;
  if (touches('LU') || touches('LD')) return FACET_KIND.lip;
  return FACET_KIND.skin;
}

const toTable = (rows: readonly number[][]): Table => ({
  data: new Float32Array(rows.flat()),
  height: rows.length,
  width: (rows[0]?.length ?? 0) / 4,
});

export function buildMeshTables(): MeshTables {
  const poses = JAW_OPENINGS.map((opening) => {
    const head = buildMesh(HEAD, opening);
    const facets = [...head, ...buildMesh(NECK)];
    const triangles = facets.flatMap((facet, i) => triangulate(facet).map((corners) => ({ corners, facet: i })));
    return { facets, headTriangleCount: triangles.filter(({ facet }) => facet < head.length).length, triangles };
  });
  const [closed] = poses;

  return {
    facets: toTable(poses.map(({ facets }) => facets.flatMap((facet) => [...facet.normal, kindOf(facet)]))),
    headTriangleCount: closed?.headTriangleCount ?? 0,
    triangleCount: closed?.triangles.length ?? 0,
    triangles: toTable(
      poses.map(({ triangles }) =>
        triangles.flatMap(({ corners, facet }) => corners.flatMap((corner) => [...corner, facet])),
      ),
    ),
  };
}
