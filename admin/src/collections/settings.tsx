import TextCell from 'src/ui/TextCell';
import { toValueText } from 'src/utils/parseValue';

import type { CollectionDescriptor } from './descriptor';

import { TIMESTAMP_FIELDS } from './shared';

/** A value as the form shows it, for its type to be seen: `false` and not "No", a number stored as a text in quotes. */
const asTyped = (value: unknown) => (typeof value === 'object' && value !== null ? value : toValueText(value));

/** The configuration of the chat. */
export const settings: CollectionDescriptor<'settings'> = {
  canCreate: true,
  columns: [
    { label: 'Key', sortBy: 'key', value: (setting) => setting.key },
    { label: 'Value', value: (setting) => <TextCell value={asTyped(setting.value)} /> },
    { label: 'Description', sortBy: 'description', value: (setting) => <TextCell value={setting.description} /> },
  ],
  filterLabels: { description: 'Description', key: 'Key' },
  form: [
    { input: 'text', label: 'Key', name: 'key', required: true },
    { input: 'textarea', label: 'Description', name: 'description' },
    {
      description: 'Read as JSON, else as a number, else as true or false, else as text. Left empty, it becomes 0.',
      input: 'mixed',
      label: 'Value',
      name: 'value',
    },
  ],
  label: 'Settings',
  name: 'settings',
  sections: [
    {
      fields: [
        { label: 'Key', span: 12, value: (setting) => setting.key },
        ...TIMESTAMP_FIELDS,
        { label: 'Description', span: 12, value: (setting) => setting.description },
        { label: 'Value', span: 12, value: (setting) => asTyped(setting.value) },
      ],
    },
  ],
  singular: 'Setting',
  title: (setting) => setting.key,
};
