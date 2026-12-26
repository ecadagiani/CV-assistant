import type { AdminLlmLimiter } from '@cv-assistant/contract/admin.ts';

import type { CollectionDescriptor } from './descriptor';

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
export const llmLimiters: CollectionDescriptor<'llm-limiters'> = {
  columns: [
    { label: 'User', sortBy: 'user', value: (limiter) => <ReferenceCell collection="users" id={limiter.user} /> },
    { label: 'IP address', sortBy: 'ipAddress', value: (limiter) => limiter.ipAddress },
    ...COUNTERS.map(({ label, name }) => ({
      label,
      numeric: true as const,
      sortBy: name,
      value: (limiter: AdminLlmLimiter) => limiter[name],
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
        { label: 'User', span: 6, value: (limiter) => <ReferenceLink collection="users" id={limiter.user} /> },
        { label: 'IP address', span: 6, value: (limiter) => limiter.ipAddress },
      ],
    },
    { fields: COUNTERS.map(({ label, name }) => ({ label, span: 6, value: (limiter) => limiter[name] })) },
  ],
  singular: 'LLM limiter',
};
