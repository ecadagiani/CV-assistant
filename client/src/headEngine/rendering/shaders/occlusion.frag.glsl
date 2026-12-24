// Baked once, after the distances: adds how much of the sky each point sees (alpha), so that the sockets, the sides of
// the nose and the neck are darker than the forehead.
uniform sampler3D uDistances;
uniform float uSlice;
out vec4 field;

const float SURFACE_REACH = .1; // a point further away does not matter: no cell reads it
const float STEP = .045;        // between two looks along the normal
const float STRENGTH = 1.7;

float distanceAt(vec3 point) { return textureLod(uDistances, (point - FIELD_MIN) / (FIELD_MAX - FIELD_MIN), 0.).r; }

vec3 normalAt(vec3 point) {
  vec2 e = vec2(.025, 0.);
  return normalize(vec3(
    distanceAt(point + e.xyy) - distanceAt(point - e.xyy),
    distanceAt(point + e.yxy) - distanceAt(point - e.yxy),
    distanceAt(point + e.yyx) - distanceAt(point - e.yyx)
  ) + 1e-5);
}

void main() {
  vec3 point = mix(FIELD_MIN, FIELD_MAX, vec3(gl_FragCoord.xy, uSlice + .5) / FIELD_SIZE);
  vec3 normal = normalAt(point);
  vec3 surface = point - normal * min(distanceAt(point), SURFACE_REACH);
  // open sky: the distance to the surface grows as fast as the step
  float sky = 1.;
  for (int i = 1; i <= 5; i++) {
    float height = STEP * float(i);
    sky -= max(0., height - distanceAt(surface + normal * height)) * STRENGTH / float(i);
  }
  field = vec4(texelFetch(uDistances, ivec3(gl_FragCoord.xy, uSlice), 0).rgb, clamp(sky, 0., 1.));
}
