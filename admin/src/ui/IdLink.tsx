import { Anchor } from '@mantine/core';

import { shortId } from 'src/utils/format';

/** A link in a table cell, named by the end of an id. The tooltip has the whole id. */
function IdLink({ href, id }: { href: string; id: string }) {
  return (
    <Anchor ff="monospace" href={href} size="sm" style={{ whiteSpace: 'nowrap' }} title={id}>
      {shortId(id)}
    </Anchor>
  );
}

export default IdLink;
