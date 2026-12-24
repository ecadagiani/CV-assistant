import { describe, expect, it } from 'vitest';

import { createResolution } from './resolution.ts';

const RETINA = 2;

/** Plays this time at this rate, and gives the scale that it leads to. */
function run(
  resolution: ReturnType<typeof createResolution>,
  framesPerSecond: number,
  seconds: number,
  ratio = RETINA,
) {
  for (let frame = 0; frame < framesPerSecond * seconds; frame++) resolution.measure(1 / framesPerSecond, ratio);
  return resolution.scaleOn(ratio);
}

describe('the resolution', () => {
  it('follows the screen, between 1.5 and 2 pixels for each CSS pixel', () => {
    expect([1, 1.5, 1.75, 2, 3].map(createResolution().scaleOn)).toStrictEqual([1.5, 1.5, 1.75, 2, 2]);
  });

  it('stays the same while the frames are on time', () => {
    const resolution = createResolution();

    expect(run(resolution, 60, 60)).toBe(2);
    expect(resolution.hasGivenUp()).toBe(false);
  });

  it.each([
    { pixels: 'one pixel', ratio: 1, scale: 1 },
    { pixels: 'two pixels', ratio: 2, scale: 1.5 },
    { pixels: 'three pixels', ratio: 3, scale: 1.5 },
  ])('keeps clean lines at a steady 30 frames per second, on a screen of $pixels', ({ ratio, scale }) => {
    const resolution = createResolution();

    expect(run(resolution, 30, 120, ratio)).toBe(scale);
    expect(resolution.hasGivenUp()).toBe(false);
  });

  it('goes down step by step while the frames are slow, and never back up', () => {
    const resolution = createResolution();
    const scales = [1, 2, 3, 4].map(() => run(resolution, 20, 45 / 20));

    expect(scales).toStrictEqual([1.75, 1.5, 1.25, 1]);
    expect(run(resolution, 60, 60)).toBe(1);
  });

  it('gives up after three slow groups in a row at the lowest scale', () => {
    const resolution = createResolution();
    const group = 45 / 20;
    run(resolution, 20, 4 * group);
    run(resolution, 20, 2 * group);
    run(resolution, 60, 45 / 60);
    run(resolution, 20, 2 * group);

    expect(resolution.hasGivenUp()).toBe(false);

    run(resolution, 20, group);

    expect(resolution.hasGivenUp()).toBe(true);
  });

  it('does not wait for many frames of a computer that draws two in a second', () => {
    const resolution = createResolution();

    expect(run(resolution, 2, 3)).toBe(1.75);

    run(resolution, 2, 18);

    expect(resolution.hasGivenUp()).toBe(true);
  });

  it('forgives a group with less than half of its frames slow', () => {
    const resolution = createResolution();
    for (let frame = 0; frame < 450; frame++) resolution.measure(frame % 2 ? 1 / 20 : 1 / 60, RETINA);

    expect(resolution.scaleOn(RETINA)).toBe(2);
  });

  it('ignores the interruptions', () => {
    const resolution = createResolution();
    for (let frame = 0; frame < 200; frame++) resolution.measure(1.5, RETINA);

    expect(resolution.scaleOn(RETINA)).toBe(2);
  });
});
