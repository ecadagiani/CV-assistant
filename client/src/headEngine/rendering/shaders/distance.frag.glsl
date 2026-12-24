// Baked once, slice after slice: how far each point of the box is from the surface of the head, and which facet is the
// nearest one. The distance is negative inside. Every value is there three times: jaw closed, half open, open.
uniform sampler2D uTriangles; // three texels each: a corner, the number of its facet. A row for each jaw
uniform int uHeadTriangleCount;     // the triangles of the neck come after those of the head
uniform int uTriangleCount;
uniform float uSlice;
layout(location = 0) out vec4 distances;
layout(location = 1) out vec4 facetIds; // divided by 255

const float PI = 3.14159265;
const float JAW_TOP = .12;     // nothing moves above
const float JOINT_WIDTH = .07; // the jaw and the neck melt into each other over this distance

float squared(vec3 v) { return dot(v, v); }

// The square of the distance to a segment that starts at `from` (seen from the point) and goes along `edge`.
float toSegment(vec3 from, vec3 edge) {
  return squared(from + edge * clamp(-dot(edge, from) / squared(edge), 0., 1.));
}

// The square of the distance to a triangle, whose corners are seen from the point.
// After `udTriangle`, Copyright (c) 2014 Inigo Quilez, MIT License (/licenses.txt):
// https://iquilezles.org/articles/triangledistance/
float toTriangle(vec3 a, vec3 b, vec3 c) {
  vec3 ab = b - a, bc = c - b, ca = a - c;
  vec3 normal = cross(ab, ca);
  float side = sign(dot(cross(ab, normal), -a)) + sign(dot(cross(bc, normal), -b)) + sign(dot(cross(ca, normal), -c));
  bool isOverTheEdge = side < 2.;
  if (isOverTheEdge) return min(min(toSegment(a, ab), toSegment(b, bc)), toSegment(c, ca));
  return dot(normal, a) * dot(normal, a) / squared(normal);
}

// Half of the solid angle that a triangle covers, seen from the point. Over a closed mesh the halves add up to 2 PI for
// a point inside, and to 0 for a point outside.
float halfSolidAngle(vec3 a, vec3 b, vec3 c) {
  float la = length(a), lb = length(b), lc = length(c);
  return atan(dot(a, cross(b, c)), la * lb * lc + dot(a, b) * lc + dot(b, c) * la + dot(c, a) * lb);
}

// The distance to the closed mesh made of the triangles [first, last[, and its nearest facet.
vec2 toMesh(vec3 point, int jaw, int first, int last) {
  float nearest = 1e9, facet = 0., angle = 0.;
  for (int i = first; i < last; i++) {
    vec4 corner = texelFetch(uTriangles, ivec2(i * 3, jaw), 0);
    vec3 a = corner.xyz - point;
    vec3 b = texelFetch(uTriangles, ivec2(i * 3 + 1, jaw), 0).xyz - point;
    vec3 c = texelFetch(uTriangles, ivec2(i * 3 + 2, jaw), 0).xyz - point;
    float d = toTriangle(a, b, c);
    if (d < nearest) {
      nearest = d;
      facet = corner.w;
    }
    angle += halfSolidAngle(a, b, c);
  }
  bool isInside = abs(angle) > PI;
  return vec2(sqrt(nearest) * (isInside ? -1. : 1.), facet);
}

// The distance to the head and to its neck, which melt into each other.
// The smooth minimum: after `smin`, Copyright (c) Inigo Quilez, MIT License (/licenses.txt):
// https://iquilezles.org/articles/smin/
vec2 toHead(vec3 point, int jaw) {
  vec2 head = toMesh(point, jaw, 0, uHeadTriangleCount);
  vec2 neck = toMesh(point, jaw, uHeadTriangleCount, uTriangleCount);
  float overlap = max(JOINT_WIDTH - abs(neck.x - head.x), 0.) / JOINT_WIDTH;
  return vec2(min(neck.x, head.x) - overlap * overlap * JOINT_WIDTH * .25, neck.x < head.x ? neck.y : head.y);
}

void main() {
  vec3 point = mix(FIELD_MIN, FIELD_MAX, vec3(gl_FragCoord.xy, uSlice + .5) / FIELD_SIZE);
  vec2 closed = toHead(point, 0), halfOpen = closed, open = closed;
  if (point.y < JAW_TOP) {
    halfOpen = toHead(point, 1);
    open = toHead(point, 2);
  }
  distances = vec4(closed.x, halfOpen.x, open.x, 1.);
  facetIds = vec4(closed.y, halfOpen.y, open.y, 255.) / 255.;
}
