import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import LongText from 'src/ui/LongText';
import TextCell from 'src/ui/TextCell';

import type { ResourceDescriptor } from './descriptor';

import { TIMESTAMP_COLUMNS, TIMESTAMP_FIELDS } from './shared';

/** The knowledge base of the LLM. */
export const knowledges: ResourceDescriptor<'knowledges'> = {
  actions: [
    {
      label: 'Reindex',
      run: () => adminFetch('/knowledges/reindex', noContentSchema, { method: 'POST' }),
      warning:
        'This embeds again every knowledge and every semantic cache question with LLM_EMBEDDING_MODEL, into its own Redis index, and costs a little money. Are you sure?',
    },
  ],
  canCreate: true,
  canDelete: true,
  columns: [
    { label: 'Key', show: (knowledge) => knowledge.key, sortBy: 'key' },
    { label: 'Text', show: (knowledge) => <TextCell value={knowledge.text} />, sortBy: 'text' },
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: { key: 'Key', text: 'Text' },
  form: [
    { input: 'text', label: 'Key', name: 'key', required: true },
    { description: 'Embedded again when the key or the text changes.', input: 'textarea', label: 'Text', name: 'text' },
  ],
  label: 'Knowledges',
  name: 'knowledges',
  sections: [
    {
      fields: [
        ...TIMESTAMP_FIELDS,
        { label: 'Key', show: (knowledge) => knowledge.key, span: 12 },
        { label: 'Text', show: (knowledge) => <LongText text={knowledge.text} />, span: 12 },
      ],
    },
  ],
  singular: 'Knowledge',
  title: (knowledge) => knowledge.key,
};
