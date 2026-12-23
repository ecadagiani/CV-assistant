/** Keeps the frames on time: a computer that cannot follow draws fewer pixels, then gives up. */
import { clamp } from './math.ts';

/** Pixels of the canvas for each CSS pixel. The lines between the cells shimmer under `min`: the last resort. */
const SCALE = { max: 2, min: 1.5 };
const LOWEST_SCALE = 1;
const STEP = 0.25;

/**
 * A frame that takes longer than this, in seconds, is slow. While there are pixels to give up, the head aims at the
 * 60 Hz of most screens. At a plain scale 25 frames per second will do: a phone that saves its battery draws 30,
 * whatever the scale.
 */
const SLOW_FRAME = { plain: 0.04, sharp: 0.0215 };
/** Longer than this, nothing was being drawn: the computer slept, or a dialog of the browser stopped the page. */
const INTERRUPTION = 1;
/** The frames are judged by groups, which end after this number of frames, or after this time when they are few. */
const GROUP = { frames: 45, seconds: 3, slowShare: 0.6 };
/** Slow groups in a row at the lowest scale before it gives up. */
const LAST_CHANCES = 3;

export function createResolution() {
  let limit = SCALE.max;
  let frames = 0;
  let slowFrames = 0;
  let duration = 0;
  let slowGroups = 0;

  const scaleOn = (devicePixelRatio: number): number => Math.min(limit, clamp(devicePixelRatio, SCALE.min, SCALE.max));

  return {
    /** True for good once the lowest scale is still too slow. */
    hasGivenUp: (): boolean => slowGroups >= LAST_CHANCES,
    /** Takes the time since the previous frame, in seconds. The scale never goes back up: it would change all the time. */
    measure: (elapsed: number, devicePixelRatio: number) => {
      if (elapsed > INTERRUPTION) return;
      const isSharp = scaleOn(devicePixelRatio) > Math.min(SCALE.min, devicePixelRatio);
      frames++;
      duration += elapsed;
      if (elapsed > (isSharp ? SLOW_FRAME.sharp : SLOW_FRAME.plain)) slowFrames++;
      if (frames < GROUP.frames && duration < GROUP.seconds) return;

      const isSlow = slowFrames > GROUP.slowShare * frames;
      if (limit === LOWEST_SCALE) slowGroups = isSlow ? slowGroups + 1 : 0;
      else if (isSlow) limit = Math.max(LOWEST_SCALE, scaleOn(devicePixelRatio) - STEP);
      frames = 0;
      slowFrames = 0;
      duration = 0;
    },
    scaleOn,
  };
}
