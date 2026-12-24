import { Text } from '@mantine/core';

import { EMPTY, formatValue } from 'src/utils/format';

/** A value of any length in a table cell, cut after two lines. The tooltip has the whole of it. */
function TextCell({ value }: { value: unknown }) {
  const text = formatValue(value);
  if (text === EMPTY) return EMPTY;
  return (
    <Text lineClamp={2} maw={360} miw={160} size="sm" title={text}>
      {text}
    </Text>
  );
}

export default TextCell;
