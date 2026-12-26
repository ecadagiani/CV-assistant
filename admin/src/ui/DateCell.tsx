import { Text } from '@mantine/core';

import { formatDate, formatValue, shortDateParts } from 'src/utils/format';

const ONE_LINE = { whiteSpace: 'nowrap' } as const;

/** A short date in a table cell, whose tooltip has the full one. In a narrow column, the time goes to a second line. */
function DateCell({ value }: { value: null | string | undefined }) {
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
      <span style={ONE_LINE}>{day}</span> <span style={ONE_LINE}>{time}</span>
    </Text>
  );
}

export default DateCell;
