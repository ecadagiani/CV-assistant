import { adminFetch } from 'src/services/api';
import { noContentSchema } from 'src/services/schemas';
import LongText from 'src/ui/LongText';
import TextCell from 'src/ui/TextCell';

import type { CollectionDescriptor } from './descriptor';

import { TIMESTAMP_COLUMNS, TIMESTAMP_FIELDS } from './shared';

/** The knowledge base of the LLM. */
export const knowledges: CollectionDescriptor<'knowledges'> = {
  actions: [
    {
      label: 'Reindex',
      run: () => adminFetch('/knowledges/reindex', noContentSchema, { method: 'POST' }),
      warning:
        'This embeds again every knowledge entry and every semantic cache question with LLM_EMBEDDING_MODEL, into its own Redis index, and costs a little money. Are you sure?',
    },
  ],
  canCreate: true,
  columns: [
    { label: 'Key', sortBy: 'key', value: (knowledge) => knowledge.key },
    { label: 'Text', sortBy: 'text', value: (knowledge) => <TextCell value={knowledge.text} /> },
    ...TIMESTAMP_COLUMNS,
  ],
  filterLabels: { key: 'Key', text: 'Text' },
  form: [
    { input: 'text', label: 'Key', name: 'key', required: true },
    {
      description: 'Embedded again when the key or the text changes.',
      input: 'textarea',
      label: 'Text',
      name: 'text',
      required: true,
    },
  ],
  label: 'Knowledge entries',
  name: 'knowledges',
  sections: [
    {
      fields: [
        ...TIMESTAMP_FIELDS,
        { label: 'Key', span: 12, value: (knowledge) => knowledge.key },
        { label: 'Text', span: 12, value: (knowledge) => <LongText text={knowledge.text} /> },
      ],
    },
  ],
  singular: 'Knowledge entry',
  title: (knowledge) => knowledge.key,
};
