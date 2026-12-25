import { describe, expect, it } from 'vitest';

import { STATS_EMPTY, STATS_SAMPLE } from '../../test/statsSample';
import { statsSchema } from './statsSchema';

describe('statsSchema', () => {
  it('should accept every series of the dashboard', () => {
    expect(statsSchema.parse(STATS_SAMPLE)).toStrictEqual(STATS_SAMPLE);
  });

  it('should accept the nulls of a day without answers', () => {
    const stats = {
      ...STATS_EMPTY,
      answerDurationsPerDay: [{ date: '2026-11-01', max: null, min: null, quartiles: [null, null, null] }],
      pricePerDay: [{ date: '2026-11-01', price: null }],
    };

    expect(statsSchema.parse(stats)).toStrictEqual(stats);
  });

  it('should accept a null when a limit is not a number', () => {
    const stats = { ...STATS_EMPTY, llmAnswersLeft: { large: null, slim: null } };

    expect(statsSchema.parse(stats)).toStrictEqual(stats);
  });

  it('should leave out a key that it does not know', () => {
    expect(statsSchema.parse({ ...STATS_EMPTY, visitCount: 3 })).toStrictEqual(STATS_EMPTY);
  });

  it('should refuse a figure that is not a number', () => {
    expect(statsSchema.safeParse({ ...STATS_EMPTY, userCount: 'many' }).success).toBe(false);
  });
});
