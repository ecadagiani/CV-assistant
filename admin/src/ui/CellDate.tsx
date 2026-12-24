import { Text } from '@mantine/core';

import { formatDate, formatValue, shortDateParts } from 'src/utils/format';

const NO_WRAP = { whiteSpace: 'nowrap' } as const;

/**
 * A date in a table cell: a short day and its time, which goes to a second line when the column is narrow. The full
 * date is in the tooltip of the browser and on the page of the document.
 */
function CellDate({ value }: { value: null | string | undefined }) {
  const parts = shortDateParts(value);
  if (!parts) return formatValue(value);
  const [day, time] = parts;
  return (
    <Text
      component="time"
      dateTime={value ?? ''}
      size="sm"
      style={{ fontVariantNumeric: 'tabular-nums' }}
      title={formatDate(value)}
    >
      <span style={NO_WRAP}>{day}</span> <span style={NO_WRAP}>{time}</span>
    </Text>
  );
}

export default CellDate;
