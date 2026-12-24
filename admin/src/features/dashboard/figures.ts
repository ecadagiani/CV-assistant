import type { AdminResourceName, AdminStats } from '@cv-assistant/contract/admin.ts';

import { EMPTY } from 'src/utils/format';

type Figure = {
  /** The collection that it counts: its card links to the list. */
  resource?: AdminResourceName;
  /** Its share of a wide screen. */
  span: 'half' | 'quarter';
  title: string;
  value: string;
};

const INTEGER = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const ONE_DECIMAL = new Intl.NumberFormat('en', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** A null means that the limit is not a number: a 0 would mislead. */
const formatRemaining = (count: null | number) => (count === null ? EMPTY : INTEGER.format(count));

/** The figures at the top of the dashboard. */
export function getFigures(stats: AdminStats): Figure[] {
  return [
    { resource: 'users', span: 'quarter', title: 'Number of users', value: INTEGER.format(stats.nbUsers) },
    {
      resource: 'conversations',
      span: 'quarter',
      title: 'Number of conversations',
      value: INTEGER.format(stats.nbConversations),
    },
    { resource: 'messages', span: 'quarter', title: 'Number of messages', value: INTEGER.format(stats.nbMessages) },
    {
      span: 'quarter',
      title: 'Average number of messages per conversation',
      value: ONE_DECIMAL.format(stats.averageConversationLength),
    },
    {
      span: 'half',
      title: 'Large LLM generations left this month',
      value: formatRemaining(stats.nbLlmLargeGenerationRemaining),
    },
    {
      span: 'half',
      title: 'Slim LLM generations left this month',
      value: formatRemaining(stats.nbLlmSlimGenerationRemaining),
    },
  ];
}
