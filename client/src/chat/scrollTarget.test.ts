import { describe, expect, it } from 'vitest';

import { followTarget, freeSpaceUnder } from './scrollTarget.ts';

describe('followTarget', () => {
  it.each([
    ['the end, when the last exchange fits', { end: 1000, exchangeTop: 1300, spaceAbove: 200 }, 1000],
    ['the start of the last exchange, when it does not fit', { end: 1000, exchangeTop: 900, spaceAbove: 200 }, 700],
    ['the top of the page, when the first exchange does not fit', { end: 1000, exchangeTop: 100, spaceAbove: 200 }, 0],
  ])('is %s', (_case, place, target) => {
    expect(followTarget(place)).toBe(target);
  });
});

describe('freeSpaceUnder', () => {
  it.each([
    [
      'fills the space under a text that fits from its first exchange',
      { bottom: 300, readableHeight: 400, tops: [100, 200] },
      200,
    ],
    [
      'starts on the first exchange that fits whole',
      { bottom: 700, readableHeight: 400, tops: [100, 200, 350, 600] },
      50,
    ],
    ['adds nothing when the text just fits', { bottom: 500, readableHeight: 400, tops: [0, 100] }, 0],
    ['adds nothing under an exchange that does not fit', { bottom: 1000, readableHeight: 400, tops: [0, 100] }, 0],
    ['adds nothing without an exchange', { bottom: 0, readableHeight: 400, tops: [] }, 0],
  ])('%s', (_case, place, expected) => {
    expect(freeSpaceUnder(place)).toBe(expected);
  });
});
