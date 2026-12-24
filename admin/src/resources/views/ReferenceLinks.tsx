import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

import { EMPTY } from 'src/utils/format';

import ReferenceLink from './ReferenceLink';

function ReferenceLinks({ ids = [], resource }: { ids: string[] | undefined; resource: AdminResourceName }) {
  if (ids.length === 0) return EMPTY;
  return (
    <>
      {ids.map((id) => (
        <div key={id}>
          <ReferenceLink id={id} resource={resource} />
        </div>
      ))}
    </>
  );
}

export default ReferenceLinks;
