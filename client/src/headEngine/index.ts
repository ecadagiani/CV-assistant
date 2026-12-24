/**
 * The head: a face seen through a filter that lets only coarse cells through. The page says what it is doing, and the
 * head chooses by itself what it looks at, when it turns and when it speaks.
 */
import type { Pointer } from './pointer';
import type { HeadEngine, HeadInput } from './types';

import { createFace } from './face';
import { startLoop } from './loop';
import { clamp } from './math';
import { createPlacement } from './placement';
import { watchPointer } from './pointer';
import { createScreen } from './rendering/screen';
import { createResolution } from './resolution';

/** A frame that comes late moves the head by this time at most, in seconds: it slows down rather than jumps. */
const LONGEST_STEP = 0.05;
/** Two frames may come at the same time, and a speed is a change divided by the time. */
const SHORTEST_STEP = 0.001;

/** Adds a canvas to an empty host, and draws nothing before the first update. Never throws when WebGL2 is missing. */
export function createHead(host: HTMLElement): HeadEngine {
  const face = createFace(Math.random);
  const placement = createPlacement();
  const resolution = createResolution();
  let input: HeadInput | null = null;
  let pointer: null | Pointer = null;

  function drawFrame(elapsed: number): boolean {
    const { clientHeight: height, clientWidth: width } = host;
    if (!input || !width || !height || !screen.isReady()) return false;

    const dt = clamp(elapsed, SHORTEST_STEP, LONGEST_STEP);
    const isCalm = input.isCalm || screen.isFlat() || resolution.hasGivenUp();
    const place = placement.step(dt, { canvas: { height, width }, isCalm, slot: input.places.slot });
    const frame = face.step(dt, { focus: place.focus, input: { ...input, isCalm }, pointer });
    const scale = resolution.scaleOn(devicePixelRatio);
    screen.draw({ canvas: { height, scale, width }, dt, face: frame, placement: place });

    host.dataset['activity'] = screen.isFlat() ? 'still' : frame.activity;
    const isMoving = place.isMoving || frame.isMoving;
    if (isMoving) resolution.measure(elapsed, devicePixelRatio);
    return isMoving;
  }

  const loop = startLoop(host, { onFrame: drawFrame, onHidden: face.skipArrival });
  const screen = createScreen(host, loop.wake);
  const sizeObserver = new ResizeObserver(loop.wake);
  sizeObserver.observe(host);
  // it wakes nothing: whenever the head minds the pointer, it is already moving
  const stopWatchingPointer = watchPointer(host, (next) => {
    pointer = next;
  });

  return {
    destroy: () => {
      loop.stop();
      sizeObserver.disconnect();
      stopWatchingPointer();
      screen.destroy();
      delete host.dataset['activity'];
    },
    update: (next) => {
      if (JSON.stringify(next) === JSON.stringify(input)) return;
      input = next;
      loop.wake();
    },
  };
}
