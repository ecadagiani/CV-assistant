import DateCell from 'src/ui/DateCell';
import { formatDate } from 'src/utils/format';

import type { ResourceDescriptor } from './descriptor';

const TYPE_LABELS: Record<string, string> = { COUNTRY: 'Country', IP: 'IP address', IP_REGEX: 'IP regex' };

/** A type unknown today shows as it is. */
const typeLabel = (type = '') => TYPE_LABELS[type] ?? type;

export const bans: ResourceDescriptor<'bans'> = {
  canCreate: true,
  canDelete: true,
  columns: [
    { label: 'Type', show: (ban) => typeLabel(ban.type), sortBy: 'type' },
    { label: 'Value', show: (ban) => ban.value, sortBy: 'value' },
    { label: 'Active', show: (ban) => ban.active, sortBy: 'active' },
    { label: 'Created at', show: (ban) => <DateCell value={ban.createdAt} />, sortBy: 'createdAt' },
  ],
  filterLabels: { active: 'Active', type: 'Type', value: 'Value' },
  filterOptionLabels: { type: TYPE_LABELS },
  form: [
    { input: 'select', label: 'Type', name: 'type', options: TYPE_LABELS, required: true },
    { input: 'text', label: 'Value', name: 'value', required: true },
    { input: 'textarea', label: 'Reason', name: 'reason', required: true },
    { defaultValue: 'true', input: 'boolean', label: 'Active', name: 'active' },
  ],
  label: 'Bans',
  name: 'bans',
  sections: [
    {
      fields: [
        { label: 'Type', show: (ban) => typeLabel(ban.type) },
        { label: 'Value', show: (ban) => ban.value },
        { label: 'Active', show: (ban) => ban.active },
        { label: 'Reason', show: (ban) => ban.reason, span: 12 },
        { label: 'Expires at', show: (ban) => (ban.expiresAt === null ? 'Never' : formatDate(ban.expiresAt)) },
        { label: 'Created at', show: (ban) => formatDate(ban.createdAt) },
        { label: 'Updated at', show: (ban) => formatDate(ban.updatedAt) },
      ],
    },
  ],
  singular: 'Ban',
  title: (ban) => ban.value && `${typeLabel(ban.type)} ${ban.value}`,
};
