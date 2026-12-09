import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { EMPTY } from 'src/utils/format';

import type { StatsNumber } from './types.ts';

const integer = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

/** A count that the API may answer as null: a dash rather than a misleading 0. */
const count = (value: null | number) => (value === null ? EMPTY : integer.format(value));

/** The 6 figures at the top of the dashboard: 4 counts on a row, then the LLM generations left this month. */
export function getStatsNumbers(stats: AdminStats): StatsNumber[] {
  return [
    { resource: 'users', span: 'quarter', title: 'Number of users', value: integer.format(stats.nbUsers) },
    {
      resource: 'conversations',
      span: 'quarter',
      title: 'Number of conversations',
      value: integer.format(stats.nbConversations),
    },
    { resource: 'messages', span: 'quarter', title: 'Number of messages', value: integer.format(stats.nbMessages) },
    {
      span: 'quarter',
      title: 'Average number of messages per conversation',
      value: oneDecimal.format(stats.averageConversationLength),
    },
    {
      span: 'half',
      title: 'Large LLM generations left this month',
      value: count(stats.nbLlmLargeGenerationRemaining),
    },
    {
      span: 'half',
      title: 'Slim LLM generations left this month',
      value: count(stats.nbLlmSlimGenerationRemaining),
    },
  ];
}
