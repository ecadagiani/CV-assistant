import type { AdminLlmLimiter } from '@cv-assistant/contract/admin.ts';

import type { ResourceDescriptor } from './descriptor';

import { TIMESTAMP_COLUMNS, TIMESTAMP_FIELDS } from './shared';
import ReferenceCell from './views/ReferenceCell';
import ReferenceLink from './views/ReferenceLink';

/** The numbers of a limiter: each is a column, a filter, a field of the page and a field of the form. */
const COUNTERS = [
  { label: 'Large model count', name: 'largeModelCount' },
  { label: 'Slim model count', name: 'slimModelCount' },
  { label: 'Large model limit', name: 'largeModelLimit' },
  { label: 'Slim model limit', name: 'slimModelLimit' },
] as const;

/** Created by the chat, for each user or IP address. */
export const llmLimiters: ResourceDescriptor<'llm-limiters'> = {
  canDelete: true,
  columns: [
    { label: 'User', show: (limiter) => <ReferenceCell id={limiter.user} resource="users" />, sortBy: 'user' },
    { label: 'IP address', show: (limiter) => limiter.ipAddress, sortBy: 'ipAddress' },
    ...COUNTERS.map(({ label, name }) => ({
      label,
      numeric: true as const,
      show: (limiter: AdminLlmLimiter) => limiter[name],
      sortBy: name,
    })),
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: {
    ...Object.fromEntries(COUNTERS.map(({ label, name }) => [name, label])),
    ipAddress: 'IP address',
    user: 'User ID',
  },
  form: COUNTERS.map(({ label, name }) => ({ input: 'number', label, name, required: true })),
  label: 'LLM limiters',
  name: 'llm-limiters',
  sections: [
    {
      fields: [
        ...TIMESTAMP_FIELDS,
        { label: 'User', show: (limiter) => <ReferenceLink id={limiter.user} resource="users" />, span: 6 },
        { label: 'IP address', show: (limiter) => limiter.ipAddress, span: 6 },
      ],
    },
    { fields: COUNTERS.map(({ label, name }) => ({ label, show: (limiter) => limiter[name], span: 6 })) },
  ],
  singular: 'LLM limiter',
};
