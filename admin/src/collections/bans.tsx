import DateCell from 'src/ui/DateCell';
import { formatDate } from 'src/utils/format';

import type { CollectionDescriptor } from './descriptor';

const TYPE_LABELS: Record<string, string> = { COUNTRY: 'Country', IP: 'IP address', IP_REGEX: 'IP regex' };

/** A type unknown today shows as it is. */
const typeLabel = (type = '') => TYPE_LABELS[type] ?? type;

export const bans: CollectionDescriptor<'bans'> = {
  canCreate: true,
  columns: [
    { label: 'Type', sortBy: 'type', value: (ban) => typeLabel(ban.type) },
    { label: 'Value', sortBy: 'value', value: (ban) => ban.value },
    { label: 'Active', sortBy: 'active', value: (ban) => ban.active },
    { label: 'Created at', sortBy: 'createdAt', value: (ban) => <DateCell value={ban.createdAt} /> },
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
        { label: 'Type', value: (ban) => typeLabel(ban.type) },
        { label: 'Value', value: (ban) => ban.value },
        { label: 'Active', value: (ban) => ban.active },
        { label: 'Reason', span: 12, value: (ban) => ban.reason },
        { label: 'Expires at', value: (ban) => (ban.expiresAt === null ? 'Never' : formatDate(ban.expiresAt)) },
        { label: 'Created at', value: (ban) => formatDate(ban.createdAt) },
        { label: 'Updated at', value: (ban) => formatDate(ban.updatedAt) },
      ],
    },
  ],
  singular: 'Ban',
  title: (ban) => ban.value && `${typeLabel(ban.type)} ${ban.value}`,
};
