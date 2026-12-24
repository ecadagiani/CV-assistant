/** The methods of a limiter built in memory, without a database. */
import { describe, expect, it } from 'vitest';

import type { ModelSize } from '../constants.ts';

import { LlmLimiterModel } from './llmLimiter.ts';

describe('incrementModelCount', () => {
  it.each([
    { expected: { largeModelCount: 5, slimModelCount: 7 }, modelSize: 'LARGE' as const },
    { expected: { largeModelCount: 4, slimModelCount: 8 }, modelSize: 'SLIM' as const },
  ])('should count one more answer when the $modelSize model gave it', ({ expected, modelSize }) => {
    const limiter = new LlmLimiterModel({ largeModelCount: 4, slimModelCount: 7 });

    limiter.incrementModelCount(modelSize);

    expect(limiter.toObject()).toMatchObject(expected);
  });

  it('should name the size when no model has it', () => {
    const limiter = new LlmLimiterModel({ largeModelCount: 4, slimModelCount: 7 });

    expect(() => {
      limiter.incrementModelCount('MEDIUM' as ModelSize);
    }).toThrow('Invalid model size: MEDIUM');
  });
});

describe('isTooOld', () => {
  it.each([
    { expected: true, now: '2026-03-11T12:00:00', updatedAt: '2026-02-23T23:59:59' }, // last month, 16 days ago
    { expected: false, now: '2026-03-11T12:00:00', updatedAt: '2026-02-24T00:00:00' }, // last month, 15 days ago
    { expected: false, now: '2026-03-31T12:00:00', updatedAt: '2026-03-01T00:00:00' }, // this month, 30 days ago
  ])('should give $expected on $now when the last answer dates from $updatedAt', ({ expected, now, updatedAt }) => {
    const limiter = new LlmLimiterModel({ updatedAt: new Date(updatedAt) });

    expect(limiter.isTooOld(new Date(now))).toBe(expected);
  });
});
