import { Anchor } from '@mantine/core';

import { shortId } from 'src/utils/format';

/**
 * A link to a document in a table cell, named by the end of its id on one line: the whole id is in the tooltip of the
 * browser, in the link, and on the page it leads to.
 */
function IdLink({ href, id }: { href: string; id: string }) {
  return (
    <Anchor ff="monospace" href={href} size="sm" style={{ whiteSpace: 'nowrap' }} title={id}>
      {shortId(id)}
    </Anchor>
  );
}

export default IdLink;
