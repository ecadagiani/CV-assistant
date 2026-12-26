import { describe, expect, it } from 'vitest';

import { STATS_EMPTY } from '../../../test/statsSample';
import { getFigures } from './figures';

describe('getFigures', () => {
  it('should give the 6 figures of the dashboard', () => {
    const figures = getFigures({
      ...STATS_EMPTY,
      averageConversationLength: 4.26,
      conversationCount: 1234,
      llmAnswersLeft: { large: 1480.4, slim: 9200 },
      messageCount: 5260,
      userCount: 987,
    });

    expect(figures).toStrictEqual([
      { collection: 'users', span: 'quarter', title: 'Number of users', value: '987' },
      { collection: 'conversations', span: 'quarter', title: 'Number of conversations', value: '1,234' },
      { collection: 'messages', span: 'quarter', title: 'Number of messages', value: '5,260' },
      { span: 'quarter', title: 'Average number of messages per conversation', value: '4.3' },
      { span: 'half', title: 'Large LLM generations left this month', value: '1,480' },
      { span: 'half', title: 'Slim LLM generations left this month', value: '9,200' },
    ]);
  });
});
