import type { AdminSemanticCacheQuery, AdminSemanticCacheResponse } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/components/DataTable';

import BooleanBadge from 'src/components/BooleanBadge';
import DataTable from 'src/components/DataTable';
import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import { formatDistance, formatValue, shortText } from 'src/utils/format';

import type { ResourceDescriptor } from './types.ts';

import {
  cellText,
  COMMON_FILTER_LABELS,
  jsonValue,
  longText,
  referenceCell,
  referenceLinks,
  TIMESTAMP_COLUMNS,
  timestampFields,
} from './render.tsx';
import SemanticCacheNearest from './semanticCacheNearest.tsx';

// a question is a sentence of a visitor: the title keeps its start
const TITLE_LENGTH = 60;

/** A row of a nested table: its key, from its id or else its position. */
const withKeys = <Row extends { _id?: string | undefined }>(rows: readonly Row[] = []) =>
  rows.map((row, index) => ({ ...row, key: row._id ?? String(index) }));

const RESPONSE_COLUMNS: Column<AdminSemanticCacheResponse>[] = [
  { header: 'Language', render: (response) => formatValue(response.language) },
  { header: 'Response', render: (response) => longText(response.response) },
  { header: 'Tool calls', render: (response) => jsonValue(response.toolCalls) },
  {
    header: 'Searched knowledges',
    render: (response) => referenceLinks('knowledges', response.searchedKnowledges),
  },
];

const QUERY_COLUMNS: Column<AdminSemanticCacheQuery>[] = [
  { header: 'Question', render: (query) => formatValue(query.question) },
  // the L2 distance of the two embeddings, as in the nearest semantic caches
  { header: 'Distance', numeric: true, render: (query) => formatDistance(query.distance) },
  { header: 'Used', render: (query) => <BooleanBadge value={query.wasUsed} /> },
  { header: 'Message', render: (query) => referenceCell('messages', query.message) },
];

const ARRAY_DESCRIPTION = 'A JSON array, which replaces the stored one.';

/** Created by the chat: the admin verifies, corrects or disables an answer. */
const semanticCaches: ResourceDescriptor<'semantic-caches'> = {
  actions: [
    {
      confirm:
        'Be careful: this re-embeds every semantic cache question, and costs some money (about $0.13 for 100,000 questions). Are you sure?',
      label: 'Re-embed',
      run: () => adminFetch('/semantic-caches/re-embed', noContentSchema, { method: 'POST' }),
    },
  ],
  canRemove: true,
  columns: [
    { header: 'Question', render: (cache) => cellText(cache.question), sortBy: 'question' },
    { header: 'Response example', render: (cache) => cellText(cache.responses?.[0]?.response) },
    { header: 'Verified', render: (cache) => <BooleanBadge value={cache.isVerified} />, sortBy: 'isVerified' },
    { header: 'Use cache', render: (cache) => <BooleanBadge value={cache.shouldUseCache} />, sortBy: 'shouldUseCache' },
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: {
    ...COMMON_FILTER_LABELS,
    isVerified: 'Verified',
    model: 'Model',
    prompt: 'Prompt',
    question: 'Question',
    'responses.response': 'Response',
    shouldUseCache: 'Use cache',
  },
  form: [
    { input: 'boolean', label: 'Verified', name: 'isVerified' },
    {
      description: 'Off: the chat never answers from this cache.',
      input: 'boolean',
      label: 'Use cache',
      name: 'shouldUseCache',
    },
    { description: 'A new question is embedded again.', input: 'textarea', label: 'Question', name: 'question' },
    { description: ARRAY_DESCRIPTION, input: 'json', label: 'Responses', name: 'responses' },
    { description: ARRAY_DESCRIPTION, input: 'json', label: 'Queries', name: 'queries' },
  ],
  group: 'llm',
  label: 'Semantic caches',
  name: 'semantic-caches',
  sections: [
    {
      fields: [
        ...timestampFields(6),
        { label: 'Model', render: (cache) => formatValue(cache.model), span: 3 },
        { label: 'Model size', render: (cache) => formatValue(cache.modelSize), span: 3 },
        { label: 'Verified', render: (cache) => <BooleanBadge value={cache.isVerified} />, span: 3 },
        { label: 'Use cache', render: (cache) => <BooleanBadge value={cache.shouldUseCache} />, span: 3 },
      ],
    },
    {
      fields: [
        { label: 'Question', render: (cache) => formatValue(cache.question), span: 12 },
        {
          label: 'Responses',
          render: (cache) => (
            <DataTable
              columns={RESPONSE_COLUMNS}
              empty="No response."
              getRowId={(response) => response.key}
              rows={withKeys(cache.responses)}
            />
          ),
          span: 12,
        },
      ],
    },
    { fields: [{ label: 'Prompt', render: (cache) => longText(cache.prompt), span: 12 }] },
    {
      fields: [
        {
          label: 'Queries',
          render: (cache) => (
            <DataTable
              columns={QUERY_COLUMNS}
              empty="No query."
              getRowId={(query) => query.key}
              rows={withKeys(cache.queries)}
            />
          ),
          span: 12,
        },
      ],
    },
    {
      fields: [
        { label: 'Nearest semantic caches', render: (cache) => <SemanticCacheNearest id={cache._id} />, span: 12 },
      ],
    },
  ],
  singular: 'Semantic cache',
  title: (cache) => cache.question && shortText(cache.question, TITLE_LENGTH),
};

export default semanticCaches;
