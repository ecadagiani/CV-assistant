import { useState } from 'react';

import type { AdminNearestResponse } from '@cv-assistant/contract/admin.ts';
import type { Column } from 'src/components/DataTable';

import Button from 'src/components/Button';
import Caption from 'src/components/Caption';
import DataTable from 'src/components/DataTable';
import Loading from 'src/components/Loading';
import Notice from 'src/components/Notice';
import useAdminQuery from 'src/hooks/useAdminQuery';
import { nearestSchema } from 'src/services/schemas';
import { formatDistance } from 'src/utils/format';

import { referenceCell } from './render.tsx';

type Neighbour = { position: number } & AdminNearestResponse['nearest'][number];

const NEIGHBOUR_COLUMNS: Column<Neighbour>[] = [
  { header: '#', numeric: true, render: (neighbour) => neighbour.position },
  { header: 'Semantic cache', render: (neighbour) => referenceCell('semantic-caches', neighbour._id) },
  // the L2 distance of the two embeddings: 0 for the same question
  { header: 'Distance', numeric: true, render: (neighbour) => formatDistance(neighbour.score) },
  { header: 'Question', render: (neighbour) => neighbour.question },
];

/** Embeds the question of the cache and lists the closest caches, the closest first. */
function NearestList({ id }: { id: string }) {
  const nearest = useAdminQuery(`/semantic-caches/${encodeURIComponent(id)}/nearest`, nearestSchema);
  if (nearest.error) {
    return (
      <Notice actions={<Button onClick={nearest.reload}>Try again</Button>} title="No neighbours" tone="error">
        {nearest.error.message}
      </Notice>
    );
  }
  if (!nearest.data) return <Loading label="Loading the nearest semantic caches" />;
  return (
    <>
      <Caption>Embedding the question took {nearest.data.totalTokens} tokens.</Caption>
      <DataTable
        columns={NEIGHBOUR_COLUMNS}
        empty="No other semantic cache."
        getRowId={(neighbour) => neighbour._id}
        rows={nearest.data.nearest.map((neighbour, index) => ({ ...neighbour, position: index + 1 }))}
      />
    </>
  );
}

/**
 * The semantic caches whose question is closest to this one, loaded on demand: each load embeds the question,
 * which costs a few tokens.
 */
function SemanticCacheNearest({ id }: { id: string }) {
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

export default SemanticCacheNearest;
