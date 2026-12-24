import { describe, expect, it } from 'vitest';

import { STATS_EMPTY, STATS_SAMPLE } from '../../../test/statsSample';
import { getFigures } from './figures';

describe('getFigures', () => {
  it('should give the 6 figures of the dashboard', () => {
    expect(getFigures(STATS_SAMPLE)).toStrictEqual([
      { resource: 'users', span: 'quarter', title: 'Number of users', value: '987' },
      { resource: 'conversations', span: 'quarter', title: 'Number of conversations', value: '1,234' },
      { resource: 'messages', span: 'quarter', title: 'Number of messages', value: '5,260' },
      { span: 'quarter', title: 'Average number of messages per conversation', value: '4.3' },
      { span: 'half', title: 'Large LLM generations left this month', value: '1,480' },
      { span: 'half', title: 'Slim LLM generations left this month', value: '9,200' },
    ]);
  });

  it.each([
    [null, '—'],
    [0, '0'],
  ])('should show %s generations left as "%s"', (nbLlmLargeGenerationRemaining, value) => {
    const figures = getFigures({ ...STATS_EMPTY, nbLlmLargeGenerationRemaining });

    expect(figures).toContainEqual({ span: 'half', title: 'Large LLM generations left this month', value });
  });
});
