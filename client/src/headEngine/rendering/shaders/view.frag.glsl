// Second pass of a frame: the image. Each pixel sends a ray through the grid, from cell to cell, until it meets a cube
// that the first pass switched on; the others go on to the room.
uniform sampler2D uCells;
uniform vec2 uHeadCenter;  // in pixels, from the bottom left corner
uniform float uPixelSize;  // what a pixel covers of the plane that goes through the middle of the head
uniform vec3 uHeadColor;
uniform vec3 uHeadShade;
uniform vec3 uLineColor;
uniform vec3 uAccentColor;
uniform float uSparkle;    // the share of the cells that switch on in the accent color
out vec4 color;

const float SETTLED = .02;   // a cooler cell does not move any more
const float JOINT = .042;    // half of the line between two cubes, in cells

// Interleaved gradient noise, by Jorge Jimenez (SIGGRAPH 2014): neighbours get values far from each other.
float noise(vec3 p) { return fract(52.9829189 * fract(dot(p, vec3(.06711056, .00583715, .0412311)))); }

vec4 cellAt(ivec3 index) { return texelFetch(uCells, texelOf(index), 0); }

float isOnAt(ivec3 index) { return isInGrid(index) && isOn(cellAt(index)) ? 1. : 0.; }

// The sides of a cube take the light differently: more on top, less below.
float lightOnSide(vec3 normal) {
  return dot(max(normal, 0.), vec3(-.13, .12, 0.)) + dot(max(-normal, 0.), vec3(.05, -.20, -.10));
}

// Where a ray enters a box and where it leaves it: x and y. It misses the box when x is not under y.
// The normal: after `boxIntersection`, Copyright (c) Inigo Quilez, MIT License (/licenses.txt):
// https://iquilezles.org/articles/boxfunctions/
vec2 crossBox(vec3 from, vec3 inverse, vec3 low, vec3 high, out vec3 normal) {
  vec3 a = (low - from) * inverse, b = (high - from) * inverse, enter = min(a, b), leave = max(a, b);
  normal = -sign(inverse) * step(enter.yzx, enter.xyz) * step(enter.zxy, enter.xyz);
  return vec2(max(max(enter.x, enter.y), enter.z), min(min(leave.x, leave.y), leave.z));
}

// A cell that switches stays in its place: a cube that grows as it comes on, or shrinks as it goes out.
vec3 switchingColor(ivec3 index, vec4 cell, vec3 normal) {
  if (isOn(cell) && cell.b > .45 && noise(vec3(index)) < uSparkle) return uAccentColor;
  return mix(uHeadShade, uHeadColor, clamp(cell.g * .9 + .04 + lightOnSide(normal), 0., 1.));
}

// A cube at rest: the tone of its facet, the shade of the cubes in front of it, and the joints with its neighbours.
vec3 cubeColor(ivec3 index, vec4 cell, vec3 normal, vec3 point, vec3 ray, float t) {
  vec3 side = abs(normal);
  ivec3 front = index + ivec3(normal);
  ivec3 a = side.x > .5 ? ivec3(0, 1, 0) : ivec3(1, 0, 0), b = side.z > .5 ? ivec3(0, 1, 0) : ivec3(0, 0, 1);
  float neighbours = isOnAt(front + a) + isOnAt(front - a) + isOnAt(front + b) + isOnAt(front - b);
  float diagonals = isOnAt(front + a + b) + isOnAt(front + a - b) + isOnAt(front - a + b) + isOnAt(front - a - b);
  float light = lightOnSide(normal);
  float tone = cell.g * (1. + light * 1.1) + light * .45 - (neighbours + .5 * diagonals) * .018;
  vec3 cube = isCavity(cell) ? uLineColor : mix(uHeadShade, uHeadColor, clamp(tone, 0., 1.));

  // the cubes of a block are joined: the line goes around the block
  float block = blockWidth(vec3(index));
  vec3 inBlock = fract(point / block), toEdge = min(inBlock, 1. - inBlock) * block;
  // what the pixel covers of this side along each axis, in cells: the line is drawn for the share it takes of it
  vec3 right = CAMERA_AXES[0], up = CAMERA_AXES[1];
  float facing = dot(ray, side);
  vec3 covered = abs(right - ray * dot(right, side) / facing) + abs(up - ray * dot(up, side) / facing);
  covered = max(covered * t * uPixelSize / uCellSize, 1e-4);
  vec3 lines = clamp((min(toEdge + covered * .5, JOINT) - max(toEdge - covered * .5, -JOINT)) / covered, 0., 1.);
  lines *= 1. - side;
  float cellInPixels = uCellSize / (uPixelSize * t);
  return mix(cube, uLineColor, max(lines.x, max(lines.y, lines.z)) * .8 * smoothstep(2.5, 7., cellInPixels));
}

// Follows a ray from cell to cell (Amanatides and Woo, 1987), and jumps over the space that the first pass found empty.
bool meetsHead(vec3 ray, out vec3 seen) {
  // from here on, the unit is the cell and the origin the corner of the grid
  vec3 from = (cameraPosition() - uGridOrigin) / uCellSize, along = ray / uCellSize, inverse = 1. / along;
  vec3 normal;
  vec2 inGrid = crossBox(from, inverse, vec3(0.), vec3(uGridSize), normal);
  if (inGrid.x >= inGrid.y) return false;

  float t = inGrid.x, perCell = 1. / length(along);
  vec3 forward = sign(along);
  ivec3 index = clamp(ivec3(floor(from + along * (t + 1e-5))), ivec3(0), uGridSize - 1);
  vec3 leaves = (vec3(index) + max(forward, 0.) - from) * inverse; // when the ray leaves the cell, along each axis
  int longestWay = uGridSize.x + uGridSize.y + uGridSize.z; // no ray crosses more cells
  for (int i = 0; i < longestWay; i++) {
    vec4 cell = cellAt(index);
    if (isCavity(cell) || (isOn(cell) && cell.b <= SETTLED)) {
      seen = cubeColor(index, cell, normal, from + along * t, ray, t);
      return true;
    }
    if (cell.b > SETTLED) {
      float halfSize = isOn(cell) ? .5 - .34 * cell.b : .42 * cell.b;
      vec3 center = vec3(index) + .5, cubeNormal;
      vec2 inCube = crossBox(from, inverse, center - halfSize, center + halfSize, cubeNormal);
      if (inCube.x < inCube.y) {
        seen = switchingColor(index, cell, cubeNormal);
        return true;
      }
    }

    float empty = floor(cell.a * 255. + .5);
    if (empty > 3.) {
      t += (empty - 1.) * perCell;
      index = ivec3(floor(from + along * t));
      leaves = (vec3(index) + max(forward, 0.) - from) * inverse;
    } else {
      vec3 axis = leaves.y < leaves.z ? vec3(0., 1., 0.) : vec3(0., 0., 1.);
      if (leaves.x < leaves.y && leaves.x < leaves.z) axis = vec3(1., 0., 0.);
      t = dot(leaves, axis);
      leaves += axis * abs(inverse);
      index += ivec3(axis * forward);
      normal = -axis * forward;
    }
    if (!isInGrid(index)) return false;
  }
  return false;
}

void main() {
  vec2 onPlane = (gl_FragCoord.xy - uHeadCenter) * uPixelSize;
  vec3 ray = CAMERA_AXES * vec3(onPlane, -uCameraDistance); // reaches the plane of the head at t = 1
  ray += vec3(lessThan(abs(ray), vec3(1e-5))) * 2e-5;       // no division by zero

  vec3 seen;
  if (!meetsHead(ray, seen)) seen = roomColor(ray);
  // a grain of less than one level: the wide gradients of the walls would show bands
  color = vec4(seen + (noise(vec3(gl_FragCoord.xy, 0.)) - .5) / 255., 1.);
}
