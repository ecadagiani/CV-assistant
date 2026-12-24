import { describe, expect, it } from 'vitest';

import { computeFreeSpace, computeTarget } from './scrollTarget';

describe('computeTarget', () => {
  it('should be the end of the conversation when the last exchange fits in the page', () => {
    expect(computeTarget({ end: 1400, exchangeTop: 1700, spaceAbove: 100 })).toBe(1400);
  });

  it('should be the start of the last exchange, under the head, when it is longer than the page', () => {
    expect(computeTarget({ end: 3000, exchangeTop: 1700, spaceAbove: 100 })).toBe(1600);
  });

  it('should be the top of the page when the first exchange is longer than the page', () => {
    expect(computeTarget({ end: 3000, exchangeTop: 50, spaceAbove: 100 })).toBe(0);
  });
});

describe('computeFreeSpace', () => {
  it('should fill the page under the text when the whole conversation fits', () => {
    expect(computeFreeSpace({ bottom: 300, readableHeight: 500, tops: [0, 200] })).toBe(200);
  });

  it('should start the page on the first exchange that fits whole when the conversation is longer', () => {
    expect(computeFreeSpace({ bottom: 900, readableHeight: 500, tops: [0, 500, 700] })).toBe(100);
  });

  it('should add nothing when the last exchange is longer than the page', () => {
    expect(computeFreeSpace({ bottom: 1500, readableHeight: 500, tops: [0, 700] })).toBe(0);
  });
});
