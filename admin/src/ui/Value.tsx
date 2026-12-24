import { Badge, Code } from '@mantine/core';
import { isValidElement } from 'react';

import { EMPTY, formatValue } from 'src/utils/format';

/**
 * A value of a document: a dash when it is missing, a badge for a boolean, JSON for an object, else its text. An
 * element shows as it is.
 */
function Value({ value }: { value: unknown }) {
  if (isValidElement(value)) return value;
  if (Array.isArray(value) && value.length === 0) return EMPTY;
  if (typeof value === 'boolean') {
    return (
      // max-content: in a narrow column, the word stays whole
      <Badge color={value ? 'teal' : 'gray'} miw="max-content" variant="light">
        {formatValue(value)}
      </Badge>
    );
  }
  if (typeof value === 'object' && value !== null && Object.keys(value).length > 0) {
    return (
      <Code block mah={480} style={{ overflow: 'auto', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
        {JSON.stringify(value, null, 2)}
      </Code>
    );
  }
  return formatValue(value);
}

export default Value;
