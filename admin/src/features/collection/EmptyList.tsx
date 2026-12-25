import type { AdminResourceName } from '@cv-assistant/contract/admin.ts';

import { listRoute, navigate } from 'src/services/route';
import Button from 'src/ui/Button';
import { countFilters, countPages, withFilters, withPage } from 'src/utils/listQuery';

type EmptyListProps = {
  /** In the plural. */
  label: string;
  query: URLSearchParams;
  resource: AdminResourceName;
  total: number;
};

/** Why a page of a list has no row, and the way out of it. */
function EmptyList({ label, query, resource, total }: EmptyListProps) {
  if (total > 0) {
    return (
      <>
        Nothing on this page.{' '}
        <Button
          onClick={() => {
            navigate(listRoute(resource, withPage(query, countPages(total, query))));
          }}
          size="xs"
          variant="subtle"
        >
          Go to the last page
        </Button>
      </>
    );
  }
  if (countFilters(query) > 0) {
    return (
      <>
        No {label} match these filters.{' '}
        <Button
          onClick={() => {
            navigate(listRoute(resource, withFilters(query, {})));
          }}
          size="xs"
          variant="subtle"
        >
          Clear filters
        </Button>
      </>
    );
  }
  return `No ${label} yet.`;
}

export default EmptyList;
