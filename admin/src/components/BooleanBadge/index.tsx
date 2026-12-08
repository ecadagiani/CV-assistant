import { Badge } from '@mantine/core';

/**
 * Yes or No as a badge, and a dash for a missing value: a field of an old document may lack it.
 */
function BooleanBadge({ value }: { value: boolean | null | undefined }) {
  if (value === undefined || value === null) return '—';
  return (
    <Badge color={value ? 'teal' : 'gray'} variant="light">
      {value ? 'Yes' : 'No'}
    </Badge>
  );
}

export default BooleanBadge;
