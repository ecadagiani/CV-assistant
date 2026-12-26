import type { AdminCollectionName } from '@cv-assistant/contract/admin.ts';

import { EMPTY } from 'src/utils/format';

import ReferenceLink from './ReferenceLink';

function ReferenceLinks({ collection, ids = [] }: { collection: AdminCollectionName; ids: string[] | undefined }) {
  if (ids.length === 0) return EMPTY;
  return (
    <>
      {ids.map((id) => (
        <div key={id}>
          <ReferenceLink collection={collection} id={id} />
        </div>
      ))}
    </>
  );
}

export default ReferenceLinks;
