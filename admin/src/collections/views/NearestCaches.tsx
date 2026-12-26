import { useState } from 'react';

import type { AdminNearestResponse } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/ui/DataTable/types';

import { useAdminQuery } from 'src/hooks/useAdminQuery';
import { documentPath } from 'src/services/api';
import { nearestSchema } from 'src/services/schemas';
import Button from 'src/ui/Button';
import Caption from 'src/ui/Caption';
import DataTable from 'src/ui/DataTable';
import QueryView from 'src/ui/QueryView';
import { formatDistance } from 'src/utils/format';

import { ROW_NUMBER } from '../shared';
import ReferenceCell from './ReferenceCell';

const COLUMNS: Column<AdminNearestResponse['nearest'][number]>[] = [
  ROW_NUMBER,
  { label: 'Semantic cache', value: (cache) => <ReferenceCell collection="semantic-caches" id={cache._id} /> },
  { label: 'Distance', numeric: true, value: (cache) => formatDistance(cache.distance) },
  { label: 'Question', value: (cache) => cache.question },
];

function NearestList({ id }: { id: string }) {
  const nearestQuery = useAdminQuery(`${documentPath('semantic-caches', id)}/nearest`, nearestSchema);
  return (
    <QueryView errorTitle="No neighbors" loadingLabel="Loading the nearest semantic caches" query={nearestQuery}>
      {({ nearest, totalTokens }) => (
        <>
          <Caption>Embedding the question took {totalTokens} tokens.</Caption>
          <DataTable columns={COLUMNS} empty="No other semantic cache." rows={nearest} />
        </>
      )}
    </QueryView>
  );
}

/** The caches whose questions are the closest. Loaded on demand: the API embeds the question, which costs tokens. */
function NearestCaches({ id }: { id: string }) {
  const [isRequested, setIsRequested] = useState(false);
  if (isRequested) return <NearestList id={id} />;
  return (
    <Button
      onClick={() => {
        setIsRequested(true);
      }}
    >
      Load
    </Button>
  );
}

export default NearestCaches;
