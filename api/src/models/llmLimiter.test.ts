/** The quota methods of a limiter document, built in memory without a database. */
import { describe, expect, it } from 'vitest';

import { MODEL_SIZE } from '../constants.js';
import LlmLimiterModel from './llmLimiter.js';

interface Limiter {
  incrementModelCount: (modelSize: unknown) => void;
  isLimitReached: () => boolean;
  isTooOld: (date?: Date) => boolean;
  largeModelCount: number;
  slimModelCount: number;
  whichModelToUse: () => null | string;
}

const limiter = (fields: Record<string, unknown> = {}) =>
  new LlmLimiterModel({
    ipAddress: '10.0.0.1',
    largeModelLimit: 2,
    slimModelLimit: 1,
    user: '507f1f77bcf86cd799439011',
    ...fields,
  }) as unknown as Limiter;

describe('LlmLimiter methods', () => {
  it.each([
    [0, 0, MODEL_SIZE.LARGE],
    [2, 0, MODEL_SIZE.SLIM],
    [2, 1, null],
    [0, 1, MODEL_SIZE.LARGE],
  ])('picks a model with %i large and %i slim answers used', (largeModelCount, slimModelCount, expected) => {
    expect(limiter({ largeModelCount, slimModelCount }).whichModelToUse()).toBe(expected);
  });

  it('counts the limit as reached when either model is spent', () => {
    expect(limiter().isLimitReached()).toBe(false);
    expect(limiter({ slimModelCount: 1 }).isLimitReached()).toBe(true);
    expect(limiter({ largeModelCount: 2 }).isLimitReached()).toBe(true);
  });

  it('increments the count of the given model and throws on another size', () => {
    const document = limiter();
    document.incrementModelCount(MODEL_SIZE.LARGE);
    document.incrementModelCount(MODEL_SIZE.SLIM);

    expect([document.largeModelCount, document.slimModelCount]).toStrictEqual([1, 1]);
    // characterization: the size is passed as a second argument of Error, so the message ends at the colon
    expect(() => {
      document.incrementModelCount('medium');
    }).toThrow(/^Invalid model size: $/);
  });

  it.each([
    ['2026-02-28', false], // last month, but within 15 days
    ['2026-02-10', true], // last month and more than 15 days ago
    ['2026-03-01', false], // this month
  ])('on 2026-03-11, a limiter updated on %s is too old: %s', (updatedAt, expected) => {
    expect(limiter({ updatedAt: new Date(updatedAt) }).isTooOld(new Date('2026-03-11T12:00:00'))).toBe(expected);
  });
});
