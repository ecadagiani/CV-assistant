import { describe, expect, it } from 'vitest';

import { EMPTY, formatDate, formatDistance, shortDateParts, shortId } from './format.ts';

const DATE = '2026-12-09T01:56:00.000Z';

describe('format', () => {
  it('splits a date into a short day and a time for a cell, shorter than on a page', () => {
    const [day = '', time = ''] = shortDateParts(DATE) ?? [];

    expect(day).not.toBe('');
    expect(time).not.toBe('');
    expect(day.length + time.length).toBeLessThan(formatDate(DATE).length);
    expect(shortDateParts(undefined)).toBeUndefined();
    expect(shortDateParts('not a date')).toBeUndefined();
  });

  it('keeps the end of a MongoDB id, where two ids of the same day differ', () => {
    expect(shortId('6b188e038387f4f2e51a036b')).toBe('…e51a036b');
    expect(shortId('short-id')).toBe('short-id');
  });

  it('rounds a distance to 5 decimals', () => {
    expect(formatDistance(0.029987049102783204)).toBe('0.02999');
    expect(formatDistance(0)).toBe('0.00000');
    expect(formatDistance(undefined)).toBe(EMPTY);
  });
});
