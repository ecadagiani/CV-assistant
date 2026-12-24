import { describe, expect, it } from 'vitest';

import { STATS_EMPTY, STATS_SAMPLE } from '../../test/statsSample';
import { statsSchema } from './statsSchema';

describe('statsSchema', () => {
  // the sample has a day without a duration nor a price, which MongoDB answers as null
  it('should accept the nulls of a quiet day', () => {
    expect(statsSchema.parse(STATS_SAMPLE)).toStrictEqual(STATS_SAMPLE);
  });

  it('should accept a null when a limit is not a number', () => {
    const stats = { ...STATS_EMPTY, nbLlmLargeGenerationRemaining: null, nbLlmSlimGenerationRemaining: null };

    expect(statsSchema.parse(stats)).toStrictEqual(stats);
  });

  it('should leave out a key that it does not know', () => {
    expect(statsSchema.parse({ ...STATS_EMPTY, nbVisits: 3 })).toStrictEqual(STATS_EMPTY);
  });

  it('should refuse a figure that is not a number', () => {
    expect(statsSchema.safeParse({ ...STATS_EMPTY, nbUsers: 'many' }).success).toBe(false);
  });
});
