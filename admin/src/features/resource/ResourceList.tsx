import { useState } from 'react';

import type { AnyResourceDescriptor } from 'src/resources/descriptor';

import { useAdminQuery } from 'src/hooks/useAdminQuery';
import { useMeta } from 'src/hooks/useMeta';
import { adminFetch } from 'src/services/api';
import { listRoute, navigate } from 'src/services/route';
import { bulkDeleteSchema, listSchema } from 'src/services/schemas';
import Filters from 'src/ui/Filters';
import LoadError from 'src/ui/LoadError';
import Notice from 'src/ui/Notice';
import Page from 'src/ui/Page';
import { countFilters, listPath, readFilters } from 'src/utils/listQuery';

import DocumentTable from './DocumentTable';
import ListActions from './ListActions';

/** The filters that most collections have. */
const COMMON_FILTER_LABELS = { _id: 'ID', createdAt: 'Created at', updatedAt: 'Updated at' };
const NO_SELECTION: ReadonlySet<string> = new Set();

type ResourceListProps = { descriptor: AnyResourceDescriptor; query: URLSearchParams };

/** The list of a collection. */
function ResourceList({ descriptor, query }: ResourceListProps) {
  const { canDelete, filterLabels, filterOptionLabels, label, name } = descriptor;
  const { filters } = useMeta();
  const path = listPath(name, query);
  const list = useAdminQuery(path, listSchema);
  const [areFiltersOpen, setAreFiltersOpen] = useState(false);

  // kept with the path they belong to: another page, sort or filter shows neither, and coming back shows them again
  const [selection, setSelection] = useState({ path, selected: NO_SELECTION });
  const [notice, setNotice] = useState<{ path: string; text: string }>();
  const selected = selection.path === path ? selection.selected : NO_SELECTION;

  const deleteSelected = async () => {
    const { deleted } = await adminFetch(`/${name}/bulk-delete`, bulkDeleteSchema, {
      body: { ids: [...selected] },
      method: 'POST',
    });
    setSelection({ path, selected: NO_SELECTION });
    setNotice({ path, text: `${deleted} deleted.` });
    list.reload();
  };

  return (
    <Page
      actions={
        <ListActions
          descriptor={descriptor}
          filterCount={countFilters(query)}
          onActionStarted={(action) => {
            setNotice({ path, text: `${action}: started.` });
          }}
          onDeleteSelected={deleteSelected}
          onToggleFilters={() => {
            setAreFiltersOpen(!areFiltersOpen);
          }}
          selectedCount={selected.size}
        />
      }
      subtitle={list.data && `${list.data.total} in total`}
      title={label}
    >
      {areFiltersOpen && (
        <Filters
          filters={filters[name]}
          key={JSON.stringify(readFilters(query))}
          labels={{ ...COMMON_FILTER_LABELS, ...filterLabels }}
          onApply={(next) => {
            setAreFiltersOpen(false);
            navigate(listRoute(name, next));
          }}
          optionLabels={filterOptionLabels}
          query={query}
        />
      )}
      {notice?.path === path && (
        <Notice
          onClose={() => {
            setNotice(undefined);
          }}
          tone="success"
        >
          {notice.text}
        </Notice>
      )}
      {list.error && <LoadError message={list.error.message} onRetry={list.reload} title="The list cannot load" />}
      <DocumentTable
        descriptor={descriptor}
        list={list}
        query={query}
        selection={
          canDelete && {
            onChange: (next) => {
              setSelection({ path, selected: next });
            },
            selected,
          }
        }
      />
    </Page>
  );
}

export default ResourceList;
