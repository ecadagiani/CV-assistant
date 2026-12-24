// First pass of a frame: the state of each cell of the grid, one texel each.
//
// The grid belongs to the filter, not to the head: it never moves, and the head turns behind it. All that can be seen
// is cells that switch on and off, when their center enters the head or leaves it. The texel is read again at the next
// frame, so that a switch fades, and a cell on the edge keeps its state instead of flickering.
//
// A cell takes its tone from the facet it belongs to, never from its own place: the cells of a facet share one tone and
// change together, and that is how the planes of the face can be read through cells so large.
uniform sampler2D uPreviousCells;
uniform sampler3D uFacetIds; // the nearest facet: jaw closed, half open, open
uniform sampler2D uFacets;   // normal and kind of each facet, a row for each jaw
uniform bool uIsFresh;             // there is no previous frame
uniform float uTimeStep;
uniform float uTime;
uniform float uThinking; // these three go from 0 to 1
uniform float uTalking;
uniform float uAbsence;
out vec4 cell;

const vec3 BACK_LIGHT = normalize(vec3(.86, .10, -.42)); // outlines the dark side of the head
const vec3 FILL_LIGHT = normalize(vec3(.30, -.45, .84)); // comes back from the floor
const float GLOSS = .35;
const float TONES = 9.;
const float HEAT_TIME = .34; // seconds for a switch to fade
const float EMPTY_GROWTH = 14.; // cells per second

struct Facet { float id; int kind; vec3 normal; };

// After "Hash without Sine", Copyright (c)2014 David Hoskins, MIT License (/licenses.txt):
// https://www.shadertoy.com/view/4djSRW
float hash(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

Facet facetAt(vec3 point) {
  vec3 inBox = clamp((point - FIELD_MIN) / (FIELD_MAX - FIELD_MIN), 0., .9999);
  vec3 ids = texelFetch(uFacetIds, ivec3(inBox * FIELD_SIZE), 0).rgb * 255.;
  float id = floor((uJaw < .25 ? ids.r : uJaw < .75 ? ids.g : ids.b) + .5);
  int row = uJaw < .5 ? 0 : 1;
  vec4 from = texelFetch(uFacets, ivec2(int(id), row), 0), to = texelFetch(uFacets, ivec2(int(id), row + 1), 0);
  return Facet(id, int(from.w), normalize(mix(from.xyz, to.xyz, uJaw * 2. - float(row))));
}

// The neck is where the picture that the visitor may see ends: it comes apart, and its holes run down the columns.
bool isHoleOfNeck(vec3 id, vec3 point, float seed) {
  float height = point.y - .62 * smoothstep(.40, .90, abs(point.x)) + .60 * smoothstep(.10, .45, point.z);
  float missing = 1. - smoothstep(NECK_END, -.92, height);
  float column = hash(vec3(id.x, 3., id.z));
  float falling = hash(vec3(id.x, id.y + floor(uTime * (1.2 + 2.6 * column) + column * 17.), id.z));
  return mix(seed, falling, .55) < missing * 1.02 - .02;
}

// While it thinks, some facets come loose for a beat, cell by cell. Gives how far the surface steps back, in cells.
float looseness(vec3 id, float facet, float seed) {
  float beat = uTime * .8 + hash(vec3(facet, 1., 2.)) * 9., phase = fract(beat);
  float isChosen = step(.62, hash(vec3(facet, floor(beat), 5.)));
  float swell = smoothstep(0., .3, phase) * (1. - smoothstep(.65, 1., phase));
  return uThinking * 3.4 * isChosen * swell * hash(id + floor(uTime * 5. + seed * 31.));
}

// It arrives facet after facet, from the crown to the neck, and leaves the other way. Meanwhile it is an empty shell.
bool isStillAbsent(vec3 point, float facet, float depth, float seed) {
  if (uAbsence <= .001) return false;
  float share = clamp(uAbsence * 1.7 - .35 * (point.y + 1.), 0., 1.);
  return depth < -1.05 * uCellSize || hash(vec3(facet, 9., 4.)) * .72 + seed * .28 < share * .80;
}

// How much of the light reaches a point of the head, with a soft edge.
float lightThrough(vec3 point, vec3 toLight) {
  float light = 1., way = uCellSize * 1.6;
  for (int i = 0; i < 16; i++) {
    float space = distanceToHead(point + toLight * way);
    light = min(light, .5 + space * 7. / way);
    way += clamp(space, .022, .16);
    if (light <= 0. || way > 1.3) break;
  }
  return clamp(light, 0., 1.);
}

float lightOn(Facet facet, vec3 point, float depth) {
  vec3 normal = uHeadRotation * facet.normal;
  vec3 surface = point - facet.normal * min(depth, 0.);
  float sky = mix(1., fieldAt(point).a, .75);
  float direct = max(0., dot(normal, TO_LIGHT));
  if (direct > 0.) {
    float passes = lightThrough(surface + facet.normal * uCellSize * .4, TO_LIGHT * uHeadRotation);
    direct *= mix(.16, 1., passes);
  }
  float back = pow(max(0., dot(normal, BACK_LIGHT)), 1.6);
  float fill = max(0., dot(normal, FILL_LIGHT));
  float light = (.045 + .13 * fill + .05 * max(0., normal.y)) * sky + direct * (.45 + .55 * sky) * .92 + back * .20;
  // two facets side by side never have quite the same value
  light *= .86 + .24 * hash(vec3(facet.id, 2., 8.));
  // a facet that comes square to the light flashes as a whole
  light += GLOSS * pow(max(0., dot(normal, normalize(TO_LIGHT + CAMERA_AXES[2]))), 40.) * sky;
  return pow(clamp(light, 0., 1.), 1.18);
}

// The closed lips are one row of dark cells, whatever their size.
bool isBetweenLips(vec3 point) {
  float side = abs(point.x), line = MOUTH_HEIGHT - MOUTH_FALL * side;
  return side <= MOUTH_HALF_WIDTH && point.z >= .5 && abs(point.y - line) <= max(.5 * uCellSize, .013);
}

// The open mouth is a hexagon with clean edges, whatever the cells behind it.
bool isInOpenMouth(vec3 point) {
  float middle = MOUTH_HEIGHT - .006 - .050 * uJaw;
  float top = MOUTH_HEIGHT + .007 + .3 * uCellSize, bottom = MOUTH_HEIGHT - .007 - .194 * uJaw;
  float away = point.y > middle ? (point.y - middle) / (top - middle) : (middle - point.y) / (middle - bottom);
  return away <= 1. && abs(point.x) < mix(1.026, .590, away) * MOUTH_HALF_WIDTH;
}

void main() {
  ivec2 texel = ivec2(gl_FragCoord.xy);
  ivec3 index = indexOf(texel);
  if (!isInGrid(index)) {
    cell = vec4(OFF, 0., 0., 1.);
    return;
  }
  vec4 previous = uIsFresh ? vec4(OFF, 0., 0., 0.) : texelFetch(uPreviousCells, texel, 0);
  bool wasOn = isOn(previous);

  // the cells of a block all take what stands at its center
  float block = blockWidth(vec3(index));
  vec3 id = (floor(vec3(index) / block) + .5) * block - .5;
  vec3 point = toHeadSpace(uGridOrigin + (id + .5) * uCellSize);
  float depth = distanceToHead(point); // negative inside
  float seed = hash(id + 7.);
  Facet facet = facetAt(point);

  float edge = (wasOn ? .10 : -.10) * uCellSize;
  if (uThinking > .001 && abs(depth) < uCellSize * 8.) edge -= looseness(id, facet.id, seed) * uCellSize;
  bool isLit = depth < edge && !isHoleOfNeck(id, point, seed) && !isStillAbsent(point, facet.id, depth, seed);

  // cells that linger around a talking mouth would look like teeth: they switch almost at once
  float aroundMouth = uTalking * (1. - smoothstep(.109, .189, point.y - MOUTH_HEIGHT)) * smoothstep(.15, .30, point.z);
  float heat = max(0., previous.b - uTimeStep / mix(HEAT_TIME, .07, aroundMouth));
  if (uIsFresh || abs(depth) > uCellSize * 5.) heat = 0.;
  else if (isLit != wasOn) heat = isLit ? 1. - .5 * aroundMouth : 1. - smoothstep(.1, .5, aroundMouth);

  float state = isLit ? ON : OFF, tone = previous.g;
  bool isDeep = depth <= -6. * uCellSize; // never seen
  if (isLit && !isDeep) {
    float light = lightOn(facet, point, depth);
    if (isBetweenLips(point)) light *= 1. - .70 * (1. - smoothstep(.04, .12, uJaw));
    // a lip as light as the skin would look like teeth, once the mouth opens
    if (facet.kind == FACET_LIP) light = min(light * .72, .5) * (1. - .75 * smoothstep(.08, .3, uJaw));
    light *= 1. - .62 * smoothstep(1.2, 3.2, -depth / uCellSize); // what a loose facet uncovers reads as a hole
    float target = floor(light * TONES * .9999) / (TONES - 1.);
    // a texel holds 256 tones: a smaller step would be rounded to nothing, and the tone would stop on its way
    float way = target - previous.g;
    float stride = max(abs(way) * (1. - exp(-uTimeStep * mix(5., 24., seed))), 1. / 255.);
    tone = wasOn && abs(way) > stride ? previous.g + sign(way) * stride : target;
    if (uJaw > .08 && point.z > .35) {
      if (isInOpenMouth(point)) state = CAVITY;
      else if (facet.kind == FACET_MOUTH && point.z < .66) state = CAVITY;
      else if (facet.kind == FACET_MOUTH) tone = min(tone, .12); // its floor, which would draw a bright line
    }
  }

  // how many cells the next pass may jump over. It grows slowly, or a cell that fades would be jumped over too: one by
  // one, on the beat of the clock, because a texel holds no fraction of a cell
  float empty = clamp(depth / uCellSize - 2. - (uFilter.w > 0. ? 3.5 : 0.), 0., 250.);
  float growth = floor(uTime * EMPTY_GROWTH) - floor((uTime - uTimeStep) * EMPTY_GROWTH);
  if (!uIsFresh) empty = min(empty, previous.a * 255. + growth + .51);
  cell = vec4(state, clamp(tone, 0., 1.), heat, floor(empty) / 255.);
}
