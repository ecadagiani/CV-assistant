/** Keeps the frames on time: a slow computer draws fewer pixels, then a head that stands still. */
import { clamp } from './math';

/** Canvas pixels per CSS pixel. Under `min` the lines between the cells shimmer: `lowest` is the last resort. */
const SCALE = { lowest: 1, max: 2, min: 1.5, step: 0.25 };
/**
 * The longest frame that is on time, in seconds. The head aims at 60 Hz while it has pixels to give up, then at 25: a
 * phone that saves its battery draws at 30, whatever the scale.
 */
const ON_TIME = { plain: 0.04, sharp: 0.0215 };
/** A longer gap, in seconds, is a page that was stopped (sleep, a browser dialog), not a slow one. */
const INTERRUPTION = 1;
/** Frames are judged by groups of this many, or of this many seconds, whichever comes first. */
const GROUP = { frames: 45, seconds: 3, slowShare: 0.6 };
/** Slow groups in a row, at the lowest scale, before the head gives up. */
const CHANCES = 3;

type Group = { frames: number; seconds: number; slowFrames: number };
const EMPTY_GROUP: Group = { frames: 0, seconds: 0, slowFrames: 0 };

type Quality = {
  chancesLeft: number;
  /** The highest scale still worth a try. */
  maxScale: number;
};
const BEST: Quality = { chancesLeft: CHANCES, maxScale: SCALE.max };

export function isSlowFrame(elapsed: number, scale: number, devicePixelRatio: number): boolean {
  const isSharp = scale > Math.min(SCALE.min, devicePixelRatio);
  return elapsed > (isSharp ? ON_TIME.sharp : ON_TIME.plain);
}

export const isFull = ({ frames, seconds }: Pick<Group, 'frames' | 'seconds'>): boolean =>
  frames >= GROUP.frames || seconds >= GROUP.seconds;

/** The quality after a group of frames at this scale. It never goes back up, or it would swing forever. */
export function nextQuality(
  { chancesLeft, maxScale }: Quality,
  { frames, slowFrames }: Pick<Group, 'frames' | 'slowFrames'>,
  scale: number,
): Quality {
  const isSlow = slowFrames > GROUP.slowShare * frames;
  if (maxScale === SCALE.lowest) return { chancesLeft: isSlow ? chancesLeft - 1 : CHANCES, maxScale };
  return { chancesLeft, maxScale: isSlow ? Math.max(SCALE.lowest, scale - SCALE.step) : maxScale };
}

export function createResolution(start = BEST) {
  let quality = start;
  let group = EMPTY_GROUP;

  const scaleOn = (devicePixelRatio: number): number =>
    Math.min(quality.maxScale, clamp(devicePixelRatio, SCALE.min, SCALE.max));

  return {
    /** Even the lowest scale is too slow. */
    hasGivenUp: (): boolean => quality.chancesLeft <= 0,
    /** Takes the time since the previous frame, in seconds. */
    measure: (elapsed: number, devicePixelRatio: number) => {
      if (elapsed > INTERRUPTION) return;
      const scale = scaleOn(devicePixelRatio);
      group = {
        frames: group.frames + 1,
        seconds: group.seconds + elapsed,
        slowFrames: group.slowFrames + (isSlowFrame(elapsed, scale, devicePixelRatio) ? 1 : 0),
      };
      if (!isFull(group)) return;
      quality = nextQuality(quality, group, scale);
      group = EMPTY_GROUP;
    },
    scaleOn,
  };
}
