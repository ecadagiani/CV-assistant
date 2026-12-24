import { describe, expect, it } from 'vitest';

import { formatDate, formatDistance, formatValue, shortDateParts, shortId, shortText } from './format';

describe('formatDate', () => {
  it.each([
    [undefined, '—'],
    [null, '—'],
    ['next week', 'next week'],
  ])('should show %j as "%s" when it is not a date', (value, text) => {
    expect(formatDate(value)).toBe(text);
  });
});

describe('shortDateParts', () => {
  it('should give the day, then the time', () => {
    const parts = shortDateParts('2026-12-09T13:56:00');

    expect(parts).toStrictEqual([expect.stringContaining('26'), expect.stringContaining('56')]);
  });

  it('should give nothing when the text is not a date', () => {
    expect(shortDateParts('next week')).toBeUndefined();
  });
});

describe('shortId', () => {
  it('should keep the end of a MongoDB id, where two ids of the same day differ', () => {
    expect(shortId('6b188e038387f4f2e51a036b')).toBe('…e51a036b');
  });

  it('should keep the whole of a short id', () => {
    expect(shortId('short-id')).toBe('short-id');
  });
});

describe('shortText', () => {
  it('should put a text on one line', () => {
    expect(shortText('What  is\nyour stack?', 30)).toBe('What is your stack?');
  });

  it('should cut a long text between two words', () => {
    expect(shortText('What is your favourite programming language?', 20)).toBe('What is your…');
  });

  it('should cut inside a word when the last space is in the first half', () => {
    expect(shortText('A supercalifragilistic word', 12)).toBe('A supercali…');
  });
});

describe('formatDistance', () => {
  it.each([
    [0.029987049102783204, '0.02999'],
    [0, '0.00000'],
    [undefined, '—'],
  ])('should show %j as "%s"', (distance, text) => {
    expect(formatDistance(distance)).toBe(text);
  });
});

describe('formatValue', () => {
  it.each([
    [undefined, '—'],
    [null, '—'],
    ['', '—'],
    ['a text', 'a text'],
    [0, '0'],
    [true, 'Yes'],
    [false, 'No'],
    [{ topK: 4 }, '{"topK":4}'],
  ])('should show %j as "%s"', (value, text) => {
    expect(formatValue(value)).toBe(text);
  });
});
