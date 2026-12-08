import { Badge } from '@mantine/core';

/**
 * Yes or No as a badge, and a dash for a missing value: a field of an old document may lack it.
 */
function BooleanBadge({ value }: { value: boolean | null | undefined }) {
  if (value === undefined || value === null) return '—';
  return (
    // max-content: a badge in a narrow table column keeps its word instead of an ellipsis
    <Badge color={value ? 'teal' : 'gray'} miw="max-content" variant="light">
      {value ? 'Yes' : 'No'}
    </Badge>
  );
}

export default BooleanBadge;
