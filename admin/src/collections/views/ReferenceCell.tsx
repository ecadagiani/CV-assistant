import type { AdminCollectionName } from '@cv-assistant/contract/admin.ts';

import { routeHref } from 'src/services/route';
import IdLink from 'src/ui/IdLink';
import { EMPTY } from 'src/utils/format';

function ReferenceCell({ collection, id }: { collection: AdminCollectionName; id: string | undefined }) {
  if (!id) return EMPTY;
  return <IdLink href={routeHref({ collection, id, page: 'show' })} id={id} />;
}

export default ReferenceCell;
