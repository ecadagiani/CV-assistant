import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import { formatValue } from 'src/utils/format';

import type { ResourceDescriptor } from './types.ts';

import { cellText, COMMON_FILTER_LABELS, longText, TIMESTAMP_COLUMNS, timestampFields } from './render.tsx';

/** The knowledge base of the LLM: each save embeds the key and the text, and a failed embedding cancels it. */
const knowledges: ResourceDescriptor<'knowledges'> = {
  actions: [
    {
      confirm:
        'This embeds again every knowledge and every semantic cache question with LLM_EMBEDDING_MODEL, into its own Redis index, and costs a little money. Are you sure?',
      label: 'Reindex',
      run: () => adminFetch('/knowledges/reindex', noContentSchema, { method: 'POST' }),
    },
  ],
  canCreate: true,
  canRemove: true,
  columns: [
    { header: 'Key', render: (knowledge) => formatValue(knowledge.key), sortBy: 'key' },
    { header: 'Text', render: (knowledge) => cellText(knowledge.text), sortBy: 'text' },
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: { ...COMMON_FILTER_LABELS, key: 'Key', text: 'Text' },
  form: [
    { input: 'text', label: 'Key', name: 'key', required: true },
    { description: 'Embedded again when the key or the text changes.', input: 'textarea', label: 'Text', name: 'text' },
  ],
  group: 'llm',
  label: 'Knowledges',
  name: 'knowledges',
  sections: [
    {
      fields: [
        ...timestampFields(6),
        { label: 'Key', render: (knowledge) => formatValue(knowledge.key), span: 12 },
        { label: 'Text', render: (knowledge) => longText(knowledge.text), span: 12 },
      ],
    },
  ],
  singular: 'Knowledge',
  title: (knowledge) => knowledge.key,
};

export default knowledges;
