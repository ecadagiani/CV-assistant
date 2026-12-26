/** Puts the shaders together. Each one starts with the numbers that it shares with the code, written as constants. */
import { MOUTH, NECK_END } from '../../../mesh/headMesh';
import { FACET_KIND } from '../../../mesh/meshTables';
import { CAMERA_AXES, TO_LIGHT } from '../../../viewpoint';
import cells from './cells.frag.glsl?raw';
import common from './common.glsl?raw';
import distance from './distance.frag.glsl?raw';
import vertex from './fullscreen.vert.glsl?raw';
import head from './head.glsl?raw';
import occlusion from './occlusion.frag.glsl?raw';
import room from './room.glsl?raw';
import view from './view.frag.glsl?raw';

/** The box around the head where the distance to its surface is baked, in halves of its height. `size` is in points. */
export const FIELD = { max: [1, 1.1, 1.06], min: [-1, NECK_END - 0.06, -1.04], size: [92, 118, 98] } as const;

// the version comes first: a shader is refused with anything before it, a line break included
const HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
`;

const float = (value: number): string => (Number.isInteger(value) ? `${value}.` : String(value));
const vec3 = (values: readonly number[]): string => `vec3(${values.map(float).join(', ')})`;

const CONSTANTS = `
const vec3 FIELD_MIN = ${vec3(FIELD.min)};
const vec3 FIELD_MAX = ${vec3(FIELD.max)};
const vec3 FIELD_SIZE = ${vec3(FIELD.size)};
const mat3 CAMERA_AXES = mat3(${CAMERA_AXES.map(float).join(', ')});
const vec3 TO_LIGHT = ${vec3(TO_LIGHT)};
const float MOUTH_HEIGHT = ${float(MOUTH.height)};
const float MOUTH_HALF_WIDTH = ${float(MOUTH.halfWidth)};
const float MOUTH_FALL = ${float(MOUTH.fall)};
const float NECK_END = ${float(NECK_END)};
const int FACET_MOUTH = ${FACET_KIND.mouth};
const int FACET_LIP = ${FACET_KIND.lip};
`;

const fragment = (...parts: readonly string[]): string => [HEADER, CONSTANTS, common, ...parts].join('\n');

export const SHADERS = {
  cells: fragment(head, cells),
  distance: fragment(distance),
  occlusion: fragment(occlusion),
  vertex: HEADER + vertex,
  view: fragment(head, room, view),
};
