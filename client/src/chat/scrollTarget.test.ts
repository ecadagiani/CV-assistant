import { describe, expect, it } from 'vitest';

import { followTarget, freeRoomUnder } from './scrollTarget.ts';

describe('followTarget', () => {
  it.each([
    ['the end, when the last exchange fits', { end: 1000, exchangeTop: 1300, roomAbove: 200 }, 1000],
    ['the start of the last exchange, when it does not fit', { end: 1000, exchangeTop: 900, roomAbove: 200 }, 700],
    ['the top of the page, when the first exchange does not fit', { end: 1000, exchangeTop: 100, roomAbove: 200 }, 0],
  ])('is %s', (_case, place, target) => {
    expect(followTarget(place)).toBe(target);
  });
});

describe('freeRoomUnder', () => {
  it.each([
    [
      'fills the room under a text that fits from its first exchange',
      { bottom: 300, room: 400, tops: [100, 200] },
      200,
    ],
    ['starts on the first exchange that fits whole', { bottom: 700, room: 400, tops: [100, 200, 350, 600] }, 50],
    ['adds nothing when the text just fits', { bottom: 500, room: 400, tops: [0, 100] }, 0],
    ['adds nothing under an exchange that does not fit', { bottom: 1000, room: 400, tops: [0, 100] }, 0],
    ['adds nothing without an exchange', { bottom: 0, room: 400, tops: [] }, 0],
  ])('%s', (_case, place, expected) => {
    expect(freeRoomUnder(place)).toBe(expected);
  });
});
