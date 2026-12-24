import { Spoiler, Text } from '@mantine/core';

import { EMPTY } from 'src/utils/format';

/** A text of any length on a page, folded past a few lines. */
function LongText({ monospace = false, text }: { monospace?: boolean; text: string | undefined }) {
  if (!text) return EMPTY;
  return (
    <Spoiler hideLabel="Show less" maxHeight={168} showLabel="Show more">
      <Text maw="75ch" size="sm" style={{ whiteSpace: 'pre-wrap' }} {...(monospace && { ff: 'monospace' })}>
        {text}
      </Text>
    </Spoiler>
  );
}

export default LongText;
