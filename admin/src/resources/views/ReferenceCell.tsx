import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

import { routeHref } from 'src/services/route';
import IdLink from 'src/ui/IdLink';
import { EMPTY } from 'src/utils/format';

function ReferenceCell({ id, resource }: { id: string | undefined; resource: AdminResourceName }) {
  if (!id) return EMPTY;
  return <IdLink href={routeHref({ id, page: 'show', resource })} id={id} />;
}

export default ReferenceCell;
