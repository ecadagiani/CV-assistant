import BooleanBadge from 'src/components/BooleanBadge';
import { formatDate, formatValue } from 'src/utils/format';

import type { ResourceDescriptor } from './types.ts';

import { COMMON_FILTER_LABELS, dateCell } from './render.tsx';

// the one source of the labels of the types: the list, the page, the filter, the form and the title read it
const TYPE_LABELS: Record<string, string> = { COUNTRY: 'Country', IP: 'IP address', IP_REGEX: 'IP regex' };

/** The label of a ban type; a stored type unknown today shows as it is. */
const typeLabel = (type: string | undefined) => (type ? (TYPE_LABELS[type] ?? type) : formatValue(type));

const bans: ResourceDescriptor<'bans'> = {
  canCreate: true,
  canRemove: true,
  columns: [
    { header: 'Type', render: (ban) => typeLabel(ban.type), sortBy: 'type' },
    { header: 'Value', render: (ban) => formatValue(ban.value), sortBy: 'value' },
    { header: 'Active', render: (ban) => <BooleanBadge value={ban.active} />, sortBy: 'active' },
    { header: 'Created at', render: (ban) => dateCell(ban.createdAt), sortBy: 'createdAt' },
  ],
  filterLabels: { ...COMMON_FILTER_LABELS, active: 'Active', type: 'Type', value: 'Value' },
  filterOptionLabels: { type: TYPE_LABELS },
  form: [
    { input: 'select', label: 'Type', name: 'type', options: TYPE_LABELS, required: true },
    { input: 'text', label: 'Value', name: 'value', required: true },
    { input: 'textarea', label: 'Reason', name: 'reason', required: true },
    { defaultValue: 'true', input: 'boolean', label: 'Active', name: 'active' },
  ],
  group: 'configuration',
  label: 'Bans',
  name: 'bans',
  sections: [
    {
      fields: [
        { label: 'Type', render: (ban) => typeLabel(ban.type) },
        { label: 'Value', render: (ban) => formatValue(ban.value) },
        { label: 'Active', render: (ban) => <BooleanBadge value={ban.active} /> },
        { label: 'Reason', render: (ban) => formatValue(ban.reason), span: 12 },
        { label: 'Expires at', render: (ban) => (ban.expiresAt === null ? 'Never' : formatDate(ban.expiresAt)) },
        { label: 'Created at', render: (ban) => formatDate(ban.createdAt) },
        { label: 'Updated at', render: (ban) => formatDate(ban.updatedAt) },
      ],
    },
  ],
  singular: 'Ban',
  title: (ban) => (ban.value ? `${typeLabel(ban.type)} ${ban.value}` : undefined),
};

export default bans;
