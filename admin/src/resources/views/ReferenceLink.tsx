import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

import { routeHref } from 'src/services/route';
import Link from 'src/ui/Link';
import { EMPTY } from 'src/utils/format';

/** The link from a page to another document. */
function ReferenceLink({ id, resource }: { id: string | undefined; resource: AdminResourceName }) {
  if (!id) return EMPTY;
  return <Link href={routeHref({ id, page: 'show', resource })}>{id}</Link>;
}

export default ReferenceLink;
