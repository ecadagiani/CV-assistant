/**
 * The 3D head: a mesh seen through a filter of coarse cells, drawn in WebGL2 without a library.
 *
 * The page says what it is doing (`HeadInput`); the head decides where to look and when to speak. For each frame of the
 * `loop`, `placement` finds where the head stands, `face` what it does, and `rendering` draws its `mesh`, at a
 * `resolution` that the computer can keep up with.
 */
import type { Pointer } from './pointer';
import type { HeadEngine, HeadInput } from './types';

import { createFace } from './face';
import { startLoop, timeStepOf } from './loop';
import { createPlacement } from './placement';
import { watchPointer } from './pointer';
import { createScreen } from './rendering/screen';
import { createResolution } from './resolution';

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

    const dt = timeStepOf(elapsed);
    const isStill = input.isStill || screen.isFlat() || resolution.hasGivenUp();
    const place = placement.step(dt, { canvas: { height, width }, isStill, slot: input.places.slot });
    const frame = face.step(dt, { head: place.head, input: { ...input, isStill }, pointer });
    const scale = resolution.scaleOn(devicePixelRatio);
    screen.draw({ canvas: { height, scale, width }, dt, face: frame, placement: place });

    host.dataset['activity'] = screen.isFlat() ? 'flat' : frame.activity;
    const isMoving = place.isMoving || frame.isMoving;
    if (isMoving) resolution.measure(elapsed, devicePixelRatio);
    return isMoving;
  }

  const loop = startLoop(host, { onFrame: drawFrame, onHidden: face.skipArrival });
  const screen = createScreen(host, loop.wake);
  const sizeObserver = new ResizeObserver(loop.wake);
  sizeObserver.observe(host);
  // no need to wake the loop: a head that reacts to the pointer is already moving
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
      input = next;
      loop.wake();
    },
  };
}
