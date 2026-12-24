// The empty room behind the head: three walls, a ceiling and a floor, darker toward their edges, and one shadow.
uniform vec3 uRoomMin;
uniform vec3 uRoomMax;
uniform vec3 uRoomColor;
uniform vec3 uRoomShade;
uniform float uShadowStrength; // from 0 to 1

const float BACK_WALL = 1., LEFT_WALL = .50, RIGHT_WALL = .74, CEILING = .42, FLOOR = .60;
const float CORNER_WIDTH = .16; // of the height of the room
const float REACH = 2.4;        // further than this from the head, nothing is in its shadow

// How much of the light passes beside the head on its way to a point of the room.
// The smooth minimum: after `smin`, Copyright (c) Inigo Quilez, MIT License (/licenses.txt):
// https://iquilezles.org/articles/smin/
float lightBeside(vec3 fromHead) {
  float toClosest = dot(-fromHead, TO_LIGHT);
  float passesAt = dot(fromHead, fromHead) - toClosest * toClosest;
  if (toClosest <= 0. || passesAt >= REACH * REACH) return 1.;
  float halfWay = sqrt(REACH * REACH - passesAt), way = max(toClosest - halfWay, 0.), end = toClosest + halfWay;
  vec3 start = fromHead * uHeadRotation, toLight = TO_LIGHT * uHeadRotation;
  float light = 1.;
  for (int i = 0; i < 24; i++) {
    float space = distanceToHead(start + toLight * way);
    // the further the wall, the softer the edge; the facets of the outline melt into each other
    float here = .5 + space * 2.6 / (1. + way * .16), blend = max(.22 - abs(light - here), 0.);
    light = min(light, here) - blend * blend * 1.13;
    way += clamp(space * .5, .07, .6);
    if (way > end || light < 0.) break;
  }
  return smoothstep(0., 1., light);
}

// The color seen along a ray that nothing stops. The room has no wall behind the camera.
vec3 roomColor(vec3 ray) {
  vec3 from = cameraPosition();
  vec3 toWalls = max((uRoomMin - from) / ray, (uRoomMax - from) / ray);
  if (ray.z > 0.) toWalls.z = 1e6;
  // a head that leaves by the top takes the camera with it, above the ceiling: from there it hides nothing
  if (toWalls.y < 0.) toWalls.y = 1e6;
  float t = min(toWalls.x, min(toWalls.y, toWalls.z));
  vec3 point = from + ray * t;
  bvec3 isOnWall = equal(toWalls, vec3(t));
  float light = ray.x < 0. ? LEFT_WALL : RIGHT_WALL;
  if (isOnWall.y) light = ray.y < 0. ? FLOOR : CEILING;
  if (isOnWall.z) light = BACK_WALL;

  float height = uRoomMax.y - uRoomMin.y;
  vec3 toCorner = min(point - uRoomMin, uRoomMax - point) / height;
  toCorner.z = (point.z - uRoomMin.z) / height;
  vec3 corners = exp(-toCorner / CORNER_WIDTH) * vec3(not(isOnWall));
  light -= .34 * (corners.x + corners.y + corners.z);

  // the cast shadow, and a vague one where the head is close to the back wall or above the floor
  vec3 fromHead = point - uHeadPosition;
  float vague = 0.;
  if (isOnWall.z) vague = .20 * exp(-dot(fromHead.xy * vec2(1., .8), fromHead.xy * vec2(1., .8)) / 3.2);
  if (isOnWall.y && ray.y < 0.) vague = .40 * exp(-dot(fromHead.xz, fromHead.xz) / 1.6);
  if (uShadowStrength > 0.) light -= ((1. - lightBeside(fromHead)) * .55 + vague) * uShadowStrength;
  return mix(uRoomShade, uRoomColor, clamp(light, -.35, 1.));
}
