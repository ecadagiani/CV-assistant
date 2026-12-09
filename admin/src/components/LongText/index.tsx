import { Spoiler, Text } from '@mantine/core';

/**
 * A text of any length on the page of a document, folded past a few lines behind "Show more". Its line breaks are
 * kept, and its line length stays readable on a wide screen.
 */
function LongText({ monospace = false, text }: { monospace?: boolean; text: string }) {
  return (
    <Spoiler hideLabel="Show less" maxHeight={168} showLabel="Show more">
      <Text maw="75ch" size="sm" style={{ whiteSpace: 'pre-wrap' }} {...(monospace && { ff: 'monospace' })}>
        {text}
      </Text>
    </Spoiler>
  );
}

export default LongText;
