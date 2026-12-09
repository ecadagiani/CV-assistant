import { describe, expect, it } from 'vitest';

import { STATS_EMPTY, STATS_SAMPLE } from '../../../test/statsSample.ts';
import { getStatsNumbers } from './numbers.ts';

describe('getStatsNumbers', () => {
  it('formats the 6 figures, the counts linking to their collection', () => {
    expect(getStatsNumbers(STATS_SAMPLE)).toStrictEqual([
      { resource: 'users', span: 'quarter', title: 'Number of users', value: '987' },
      { resource: 'conversations', span: 'quarter', title: 'Number of conversations', value: '1,234' },
      { resource: 'messages', span: 'quarter', title: 'Number of messages', value: '5,260' },
      { span: 'quarter', title: 'Average number of messages per conversation', value: '4.3' },
      { span: 'half', title: 'Large LLM generations left this month', value: '1,480' },
      { span: 'half', title: 'Slim LLM generations left this month', value: '9,200' },
    ]);
  });

  it('shows 0 for a new database', () => {
    expect(getStatsNumbers(STATS_EMPTY).map((figure) => figure.value)).toStrictEqual(['0', '0', '0', '0.0', '0', '0']);
  });

  it('shows a dash for the LLM generations left that the API answers as null', () => {
    const stats = { ...STATS_SAMPLE, nbLlmLargeGenerationRemaining: null, nbLlmSlimGenerationRemaining: null };

    expect(
      getStatsNumbers(stats)
        .slice(4)
        .map((figure) => figure.value),
    ).toStrictEqual(['—', '—']);
  });
});
