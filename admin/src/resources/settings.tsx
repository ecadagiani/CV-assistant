import { formatValue } from 'src/utils/format';
import { toValueText } from 'src/utils/parseValue';

import type { ResourceDescriptor } from './types.ts';

import { cellText, jsonValue, timestampFields } from './render.tsx';

/**
 * A value as it is typed in the form, so that its type shows: `false` rather than "No", "42" quoted when it is a
 * string. An object is compact in a cell and indented on the page.
 */
const valueCell = (value: unknown) =>
  cellText(typeof value === 'object' && value !== null ? JSON.stringify(value) : toValueText(value));
const valueField = (value: unknown) =>
  typeof value === 'object' && value !== null ? jsonValue(value) : formatValue(toValueText(value));

/** Read by the API through a one-hour cache, which every save and removal here empties. */
const settings: ResourceDescriptor<'settings'> = {
  canCreate: true,
  canRemove: true,
  columns: [
    { header: 'Key', render: (setting) => formatValue(setting.key), sortBy: 'key' },
    { header: 'Value', render: (setting) => valueCell(setting.value) },
    { header: 'Description', render: (setting) => cellText(setting.description), sortBy: 'description' },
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
  group: 'configuration',
  label: 'Settings',
  name: 'settings',
  sections: [
    {
      fields: [
        { label: 'Key', render: (setting) => formatValue(setting.key), span: 12 },
        ...timestampFields(6),
        { label: 'Description', render: (setting) => formatValue(setting.description), span: 12 },
        { label: 'Value', render: (setting) => valueField(setting.value), span: 12 },
      ],
    },
  ],
  singular: 'Setting',
  title: (setting) => setting.key,
};

export default settings;
