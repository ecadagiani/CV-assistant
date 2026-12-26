// What every fragment shader can use.

// The field is the box around the head where the distance to its surface is baked. From a point to its place in the
// textures of the field, from 0 to 1, and from the texel being drawn in a slice of the field to its point.
vec3 toFieldSpace(vec3 point) { return (point - FIELD_MIN) / (FIELD_MAX - FIELD_MIN); }
vec3 pointInSlice(float slice) { return mix(FIELD_MIN, FIELD_MAX, vec3(gl_FragCoord.xy, slice + .5) / FIELD_SIZE); }

// The lower of two values, which melt into each other where they are closer than `width`.
// After `smin`, Copyright (c) Inigo Quilez, MIT License (/licenses.txt):
// https://iquilezles.org/articles/smin/
float smoothMin(float a, float b, float width) {
  float overlap = max(width - abs(a - b), 0.) / width;
  return min(a, b) - overlap * overlap * width * .25;
}
