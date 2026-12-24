import type { AdminSemanticCacheQuery, AdminSemanticCacheResponse } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/ui/DataTable/types';

import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import DataTable from 'src/ui/DataTable';
import LongText from 'src/ui/LongText';
import TextCell from 'src/ui/TextCell';
import { formatDistance, shortText } from 'src/utils/format';

import type { ResourceDescriptor } from './descriptor';

import { TIMESTAMP_COLUMNS, TIMESTAMP_FIELDS } from './shared';
import NearestCaches from './views/NearestCaches';
import ReferenceCell from './views/ReferenceCell';
import ReferenceLinks from './views/ReferenceLinks';

const TITLE_LENGTH = 60;
const LIST_DESCRIPTION = 'A JSON array, which replaces the stored one.';

const RESPONSE_COLUMNS: Column<AdminSemanticCacheResponse>[] = [
  { label: 'Language', show: (response) => response.language },
  { label: 'Response', show: (response) => <LongText text={response.response} /> },
  { label: 'Tool calls', show: (response) => response.toolCalls },
  {
    label: 'Searched knowledges',
    show: (response) => <ReferenceLinks ids={response.searchedKnowledges} resource="knowledges" />,
  },
];

const QUERY_COLUMNS: Column<AdminSemanticCacheQuery>[] = [
  { label: 'Question', show: (query) => query.question },
  { label: 'Distance', numeric: true, show: (query) => formatDistance(query.distance) },
  { label: 'Used', show: (query) => query.wasUsed },
  { label: 'Message', show: (query) => <ReferenceCell id={query.message} resource="messages" /> },
];

/** The answers of the LLM that the chat gives again. Created by the chat. */
export const semanticCaches: ResourceDescriptor<'semantic-caches'> = {
  actions: [
    {
      label: 'Re-embed',
      run: () => adminFetch('/semantic-caches/re-embed', noContentSchema, { method: 'POST' }),
      warning:
        'Be careful: this re-embeds every semantic cache question, and costs some money (about $0.13 for 100,000 questions). Are you sure?',
    },
  ],
  canDelete: true,
  columns: [
    { label: 'Question', show: (cache) => <TextCell value={cache.question} />, sortBy: 'question' },
    { label: 'Response example', show: (cache) => <TextCell value={cache.responses?.[0]?.response} /> },
    { label: 'Verified', show: (cache) => cache.isVerified, sortBy: 'isVerified' },
    { label: 'Use cache', show: (cache) => cache.shouldUseCache, sortBy: 'shouldUseCache' },
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: {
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
    { description: LIST_DESCRIPTION, input: 'json', label: 'Responses', name: 'responses' },
    { description: LIST_DESCRIPTION, input: 'json', label: 'Queries', name: 'queries' },
  ],
  label: 'Semantic caches',
  name: 'semantic-caches',
  sections: [
    {
      fields: [
        ...TIMESTAMP_FIELDS,
        { label: 'Model', show: (cache) => cache.model, span: 3 },
        { label: 'Model size', show: (cache) => cache.modelSize, span: 3 },
        { label: 'Verified', show: (cache) => cache.isVerified, span: 3 },
        { label: 'Use cache', show: (cache) => cache.shouldUseCache, span: 3 },
      ],
    },
    {
      fields: [
        { label: 'Question', show: (cache) => cache.question, span: 12 },
        {
          label: 'Responses',
          show: ({ responses = [] }) => <DataTable columns={RESPONSE_COLUMNS} empty="No response." rows={responses} />,
          span: 12,
        },
      ],
    },
    { fields: [{ label: 'Prompt', show: (cache) => <LongText text={cache.prompt} />, span: 12 }] },
    {
      fields: [
        {
          label: 'Queries',
          show: ({ queries = [] }) => <DataTable columns={QUERY_COLUMNS} empty="No query." rows={queries} />,
          span: 12,
        },
      ],
    },
    {
      fields: [{ label: 'Nearest semantic caches', show: (cache) => <NearestCaches id={cache._id} />, span: 12 }],
    },
  ],
  singular: 'Semantic cache',
  title: (cache) => cache.question && shortText(cache.question, TITLE_LENGTH),
};
