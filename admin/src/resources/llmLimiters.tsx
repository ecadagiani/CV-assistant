import type { AdminLlmLimiter } from '@cv-assistant/contract/admin.ts';

import { formatValue } from 'src/utils/format';

import type { ResourceDescriptor } from './types.ts';

import { COMMON_FILTER_LABELS, referenceCell, referenceLink, TIMESTAMP_COLUMNS, timestampFields } from './render.tsx';

/** The counters and their limits, in the order of the list and of the form. */
const COUNTERS = [
  { label: 'Large model count', name: 'largeModelCount' },
  { label: 'Slim model count', name: 'slimModelCount' },
  { label: 'Large model limit', name: 'largeModelLimit' },
  { label: 'Slim model limit', name: 'slimModelLimit' },
] as const;

/** Created by the chat for each user or IP: the admin edits its counts and limits. */
const llmLimiters: ResourceDescriptor<'llm-limiters'> = {
  canRemove: true,
  columns: [
    { header: 'User', render: (limiter) => referenceCell('users', limiter.user), sortBy: 'user' },
    { header: 'IP address', render: (limiter) => formatValue(limiter.ipAddress), sortBy: 'ipAddress' },
    ...COUNTERS.map(({ label, name }) => ({
      header: label,
      numeric: true as const,
      render: (limiter: AdminLlmLimiter) => formatValue(limiter[name]),
      sortBy: name,
    })),
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: {
    ...COMMON_FILTER_LABELS,
    ...Object.fromEntries(COUNTERS.map(({ label, name }) => [name, label])),
    ipAddress: 'IP address',
    user: 'User ID',
  },
  form: COUNTERS.map(({ label, name }) => ({ input: 'number', label, name, required: true })),
  group: 'llm',
  label: 'LLM limiters',
  name: 'llm-limiters',
  sections: [
    {
      fields: [
        ...timestampFields(6),
        { label: 'User', render: (limiter) => referenceLink('users', limiter.user), span: 6 },
        { label: 'IP address', render: (limiter) => formatValue(limiter.ipAddress), span: 6 },
      ],
    },
    {
      fields: COUNTERS.map(({ label, name }) => ({ label, render: (limiter) => formatValue(limiter[name]), span: 6 })),
    },
  ],
  singular: 'LLM limiter',
};

export default llmLimiters;
