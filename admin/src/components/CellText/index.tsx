import { Text } from '@mantine/core';

/**
 * A text of any length in a table cell, cut after two lines so that every row keeps the same height. The whole text
 * is on the page of the document, and in the tooltip of the browser.
 */
function CellText({ text }: { text: string }) {
  return (
    <Text lineClamp={2} maw={360} miw={160} size="sm" title={text}>
      {text}
    </Text>
  );
}

export default CellText;
