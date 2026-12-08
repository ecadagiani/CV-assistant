import { Code } from '@mantine/core';

/**
 * A value as indented JSON in a code block: the whole document at the bottom of its page. A long string wraps, so
 * that it reads without scrolling sideways.
 */
function JsonBlock({ value }: { value: unknown }) {
  return (
    <Code block mah={480} style={{ overflow: 'auto', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
      {JSON.stringify(value, null, 2)}
    </Code>
  );
}

export default JsonBlock;
