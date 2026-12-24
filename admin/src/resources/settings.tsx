import TextCell from 'src/ui/TextCell';
import { toValueText } from 'src/utils/parseValue';

import type { ResourceDescriptor } from './descriptor';

import { TIMESTAMP_FIELDS } from './shared';

/** A value as the form shows it, for its type to be seen: `false` and not "No", a number stored as a text in quotes. */
const asTyped = (value: unknown) => (typeof value === 'object' && value !== null ? value : toValueText(value));

/** The configuration of the chat. */
export const settings: ResourceDescriptor<'settings'> = {
  canCreate: true,
  canDelete: true,
  columns: [
    { label: 'Key', show: (setting) => setting.key, sortBy: 'key' },
    { label: 'Value', show: (setting) => <TextCell value={asTyped(setting.value)} /> },
    { label: 'Description', show: (setting) => <TextCell value={setting.description} />, sortBy: 'description' },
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
        { label: 'Key', show: (setting) => setting.key, span: 12 },
        ...TIMESTAMP_FIELDS,
        { label: 'Description', show: (setting) => setting.description, span: 12 },
        { label: 'Value', show: (setting) => asTyped(setting.value), span: 12 },
      ],
    },
  ],
  singular: 'Setting',
  title: (setting) => setting.key,
};
