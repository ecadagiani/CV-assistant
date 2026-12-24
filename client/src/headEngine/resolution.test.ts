import { describe, expect, it } from 'vitest';

import { createResolution, isFull, isSlowFrame, nextQuality } from './resolution';

describe('isSlowFrame', () => {
  it.each([
    { elapsed: 0.021, isSlow: false, pixels: 2, scale: 2 },
    { elapsed: 0.022, isSlow: true, pixels: 2, scale: 2 },
    { elapsed: 0.039, isSlow: false, pixels: 2, scale: 1.5 },
    { elapsed: 0.041, isSlow: true, pixels: 2, scale: 1.5 },
    { elapsed: 0.022, isSlow: true, pixels: 1, scale: 1.25 },
    { elapsed: 0.039, isSlow: false, pixels: 1, scale: 1 },
  ])(
    'should be $isSlow when a frame of $elapsed s has a scale of $scale on a screen of $pixels',
    ({ elapsed, isSlow, pixels, scale }) => {
      expect(isSlowFrame(elapsed, scale, pixels)).toBe(isSlow);
    },
  );
});

describe('isFull', () => {
  it.each([
    { expected: false, frames: 44, seconds: 0.7 },
    { expected: true, frames: 45, seconds: 0.7 },
    { expected: false, frames: 2, seconds: 2 },
    { expected: true, frames: 3, seconds: 3 },
  ])('should be $expected when a group has $frames frames in $seconds s', ({ expected, frames, seconds }) => {
    expect(isFull({ frames, seconds })).toBe(expected);
  });
});

describe('nextQuality', () => {
  it.each([
    { maxScale: 2, slowFrames: 27 },
    { maxScale: 1.75, slowFrames: 28 },
  ])('should allow a scale of $maxScale when $slowFrames frames of 45 are slow', ({ maxScale, slowFrames }) => {
    const quality = nextQuality({ chancesLeft: 3, maxScale: 2 }, { frames: 45, slowFrames }, 2);

    expect(quality).toStrictEqual({ chancesLeft: 3, maxScale });
  });

  it('should stop at one pixel for each CSS pixel when a step would go further', () => {
    const quality = nextQuality({ chancesLeft: 3, maxScale: 1.1 }, { frames: 45, slowFrames: 45 }, 1.1);

    expect(quality).toStrictEqual({ chancesLeft: 3, maxScale: 1 });
  });

  it('should lose a chance when the lowest scale is too slow', () => {
    const quality = nextQuality({ chancesLeft: 3, maxScale: 1 }, { frames: 45, slowFrames: 45 }, 1);

    expect(quality).toStrictEqual({ chancesLeft: 2, maxScale: 1 });
  });

  it('should give back every chance when the lowest scale is on time again', () => {
    const quality = nextQuality({ chancesLeft: 1, maxScale: 1 }, { frames: 45, slowFrames: 0 }, 1);

    expect(quality).toStrictEqual({ chancesLeft: 3, maxScale: 1 });
  });
});

describe('createResolution', () => {
  it.each([
    { pixels: 1, scale: 1.5 },
    { pixels: 1.75, scale: 1.75 },
    { pixels: 3, scale: 2 },
  ])('should start at $scale when the screen has $pixels pixels for each CSS pixel', ({ pixels, scale }) => {
    expect(createResolution().scaleOn(pixels)).toBe(scale);
  });

  it('should lower the scale when three seconds were slow', () => {
    const resolution = createResolution();

    resolution.measure(1, 2);
    resolution.measure(1, 2);
    resolution.measure(1, 2);

    expect(resolution.scaleOn(2)).toBe(1.75);
  });

  it('should wait for three more seconds when it has just lowered the scale', () => {
    const resolution = createResolution();
    resolution.measure(1, 2);
    resolution.measure(1, 2);
    resolution.measure(1, 2);

    resolution.measure(1, 2);

    expect(resolution.scaleOn(2)).toBe(1.75);
  });

  it('should keep the scale when the page was stopped for longer than a second', () => {
    const resolution = createResolution();

    resolution.measure(1.5, 2);
    resolution.measure(1.5, 2);
    resolution.measure(1.5, 2);

    expect(resolution.scaleOn(2)).toBe(2);
  });

  it('should give up when the last chance of the lowest scale is slow', () => {
    const resolution = createResolution({ chancesLeft: 1, maxScale: 1 });

    resolution.measure(1, 2);
    resolution.measure(1, 2);
    resolution.measure(1, 2);

    expect(resolution.hasGivenUp()).toBe(true);
  });
});
