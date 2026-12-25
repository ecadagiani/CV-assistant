import type { AdminCollectionName } from '@cv-assistant/contract/admin.ts';

import { routeHref } from 'src/services/route';
import Link from 'src/ui/Link';
import { EMPTY } from 'src/utils/format';

function ReferenceLink({ collection, id }: { collection: AdminCollectionName; id: string | undefined }) {
  if (!id) return EMPTY;
  return <Link href={routeHref({ collection, id, page: 'show' })}>{id}</Link>;
}

export default ReferenceLink;
