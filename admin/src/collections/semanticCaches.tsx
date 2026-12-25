import type { AdminSemanticCacheQuery, AdminSemanticCacheResponse } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/ui/DataTable/types';

import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import DataTable from 'src/ui/DataTable';
import LongText from 'src/ui/LongText';
import TextCell from 'src/ui/TextCell';
import { formatDistance, shortText } from 'src/utils/format';

import type { CollectionDescriptor } from './descriptor';

import { TIMESTAMP_COLUMNS, TIMESTAMP_FIELDS } from './shared';
import NearestCaches from './views/NearestCaches';
import ReferenceCell from './views/ReferenceCell';
import ReferenceLinks from './views/ReferenceLinks';

const TITLE_LENGTH = 60;
const LIST_DESCRIPTION = 'A JSON array, which replaces the stored one.';

const RESPONSE_COLUMNS: Column<AdminSemanticCacheResponse>[] = [
  { label: 'Language', value: (response) => response.language },
  { label: 'Response', value: (response) => <LongText text={response.response} /> },
  { label: 'Tool calls', value: (response) => response.toolCalls },
  {
    label: 'Knowledge entries searched',
    value: (response) => <ReferenceLinks collection="knowledges" ids={response.searchedKnowledges} />,
  },
];

const QUERY_COLUMNS: Column<AdminSemanticCacheQuery>[] = [
  { label: 'Question', value: (query) => query.question },
  { label: 'Distance', numeric: true, value: (query) => formatDistance(query.distance) },
  { label: 'Used', value: (query) => query.wasUsed },
  { label: 'Message', value: (query) => <ReferenceCell collection="messages" id={query.message} /> },
];

/** The answers of the LLM that the chat gives again. Created by the chat. */
export const semanticCaches: CollectionDescriptor<'semantic-caches'> = {
  actions: [
    {
      label: 'Re-embed',
      run: () => adminFetch('/semantic-caches/re-embed', noContentSchema, { method: 'POST' }),
      warning:
        'Be careful: this re-embeds every semantic cache question, and costs some money (about $0.13 for 100,000 questions). Are you sure?',
    },
  ],
  columns: [
    { label: 'Question', sortBy: 'question', value: (cache) => <TextCell value={cache.question} /> },
    { label: 'Response example', value: (cache) => <TextCell value={cache.responses?.[0]?.response} /> },
    { label: 'Verified', sortBy: 'isVerified', value: (cache) => cache.isVerified },
    { label: 'Use cache', sortBy: 'shouldUseCache', value: (cache) => cache.shouldUseCache },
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
    {
      description: 'A new question is embedded again.',
      input: 'textarea',
      label: 'Question',
      name: 'question',
      required: true,
    },
    { description: LIST_DESCRIPTION, input: 'json', label: 'Responses', name: 'responses' },
    { description: LIST_DESCRIPTION, input: 'json', label: 'Queries', name: 'queries' },
  ],
  label: 'Semantic caches',
  name: 'semantic-caches',
  sections: [
    {
      fields: [
        ...TIMESTAMP_FIELDS,
        { label: 'Model', span: 3, value: (cache) => cache.model },
        { label: 'Model size', span: 3, value: (cache) => cache.modelSize },
        { label: 'Verified', span: 3, value: (cache) => cache.isVerified },
        { label: 'Use cache', span: 3, value: (cache) => cache.shouldUseCache },
      ],
    },
    {
      fields: [
        { label: 'Question', span: 12, value: (cache) => cache.question },
        {
          label: 'Responses',
          span: 12,
          value: ({ responses = [] }) => <DataTable columns={RESPONSE_COLUMNS} empty="No response." rows={responses} />,
        },
      ],
    },
    { fields: [{ label: 'Prompt', span: 12, value: (cache) => <LongText text={cache.prompt} /> }] },
    {
      fields: [
        {
          label: 'Queries',
          span: 12,
          value: ({ queries = [] }) => <DataTable columns={QUERY_COLUMNS} empty="No query." rows={queries} />,
        },
      ],
    },
    {
      fields: [{ label: 'Nearest semantic caches', span: 12, value: (cache) => <NearestCaches id={cache._id} /> }],
    },
  ],
  singular: 'Semantic cache',
  title: (cache) => cache.question && shortText(cache.question, TITLE_LENGTH),
};
