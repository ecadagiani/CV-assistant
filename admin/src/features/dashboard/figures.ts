import type { AdminCollectionName, AdminStats } from '@cv-assistant/contract/admin.ts';

type Figure = {
  /** The collection that it counts: its card links to the list. */
  collection?: AdminCollectionName;
  /** Its share of a wide screen. */
  span: 'half' | 'quarter';
  title: string;
  value: string;
};

const INTEGER = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const ONE_DECIMAL = new Intl.NumberFormat('en', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export function getFigures(stats: AdminStats): Figure[] {
  return [
    { collection: 'users', span: 'quarter', title: 'Number of users', value: INTEGER.format(stats.userCount) },
    {
      collection: 'conversations',
      span: 'quarter',
      title: 'Number of conversations',
      value: INTEGER.format(stats.conversationCount),
    },
    { collection: 'messages', span: 'quarter', title: 'Number of messages', value: INTEGER.format(stats.messageCount) },
    {
      span: 'quarter',
      title: 'Average number of messages per conversation',
      value: ONE_DECIMAL.format(stats.averageConversationLength),
    },
    {
      span: 'half',
      title: 'Large LLM generations left this month',
      value: INTEGER.format(stats.llmAnswersLeft.large),
    },
    {
      span: 'half',
      title: 'Slim LLM generations left this month',
      value: INTEGER.format(stats.llmAnswersLeft.slim),
    },
  ];
}
