// What the two passes of a frame share: the grid, the filter, and the distance to the head.
//
// Units: the head is about 2 high, from the chin to the crown. The world and the grid do not move, the head does.

uniform sampler3D uField;       // distance to the surface (jaw closed, half open, open), and the sky seen from there
uniform float uJaw;             // 0 closed, 1 open
uniform mat3 uHeadRotation;     // from the head to the world
uniform vec3 uHeadPosition;
uniform ivec3 uGridSize;        // in cells
uniform vec3 uGridOrigin;       // the lowest corner of the grid in the world
uniform float uCellSize;
uniform int uAtlasColumns;      // the atlas shows the grid slice by slice, this many on a row
uniform float uCameraDistance;
uniform vec4 uFilter;           // where it tightens on the screen: x and y, radius of 4-cell blocks, of 2-cell ones

// A cell is a texel of the atlas:
//   r  its state, one of the three below
//   g  its tone, from 0 in the shade to 1 in the light
//   b  its heat: 1 when it switches on or off, then down to 0
//   a  how many cells are empty around it, divided by 255
const float OFF = 0.;
const float CAVITY = .75; // the inside of the mouth, always dark
const float ON = 1.;
bool isOn(vec4 cell) { return cell.r > .4; }
bool isCavity(vec4 cell) { return isOn(cell) && cell.r < .9; }

bool isInGrid(ivec3 index) {
  return all(greaterThanEqual(index, ivec3(0))) && all(lessThan(index, uGridSize));
}

// The place of a cell in the atlas, and the cell of a texel: past the last slice, it is out of the grid.
ivec2 texelOf(ivec3 index) {
  return ivec2(index.z % uAtlasColumns, index.z / uAtlasColumns) * uGridSize.xy + index.xy;
}
ivec3 indexOf(ivec2 texel) {
  ivec2 slice = texel / uGridSize.xy;
  return ivec3(texel % uGridSize.xy, slice.y * uAtlasColumns + slice.x);
}

vec3 cameraPosition() { return CAMERA_AXES[2] * uCameraDistance; }

// Where a point of the grid is seen, on the plane that goes through the middle of the head.
vec2 onScreen(vec3 gridPoint) {
  vec3 ray = uGridOrigin + gridPoint * uCellSize - cameraPosition();
  return (ray * CAMERA_AXES).xy * uCameraDistance / dot(ray, -CAMERA_AXES[2]);
}

// The filter hides the head: where it tightens, cells merge into blocks. Gives the width of the block of a cell.
float blockWidth(vec3 cell) {
  if (uFilter.w <= 0.) return 1.;
  if (distance(onScreen((floor(cell / 4.) + .5) * 4.), uFilter.xy) < uFilter.z) return 4.;
  if (distance(onScreen((floor(cell / 2.) + .5) * 2.), uFilter.xy) < uFilter.w) return 2.;
  return 1.;
}

// A vector times a rotation, in this order, turns the other way: here from the world to the head.
vec3 toHeadSpace(vec3 world) { return (world - uHeadPosition) * uHeadRotation; }

vec4 fieldAt(vec3 point) { return textureLod(uField, (point - FIELD_MIN) / (FIELD_MAX - FIELD_MIN), 0.); }

// The distance from a point of the head space to the surface. Outside the baked box, the way to the box is added.
float distanceToHead(vec3 point) {
  vec3 inBox = clamp(point, FIELD_MIN + .015, FIELD_MAX - .015);
  vec3 baked = fieldAt(inBox).rgb;
  float inside = uJaw < .5 ? mix(baked.r, baked.g, uJaw * 2.) : mix(baked.g, baked.b, uJaw * 2. - 1.);
  return inside + length(point - inBox);
}
