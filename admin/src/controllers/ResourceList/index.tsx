import type { ReactNode } from 'react';

import { useState } from 'react';

import type { AnyResourceDescriptor } from 'src/resources';
import type { AdminDocument } from 'src/services/schemas';

import Button from 'src/components/Button';
import ConfirmButton from 'src/components/ConfirmButton';
import DataTable from 'src/components/DataTable';
import Filters from 'src/components/Filters';
import Notice from 'src/components/Notice';
import Page from 'src/components/Page';
import useAdminQuery from 'src/hooks/useAdminQuery';
import useMeta from 'src/hooks/useMeta';
import { navigate, routeHref } from 'src/hooks/useRoute';
import { adminFetch } from 'src/services/api';
import { bulkDeleteSchema, listSchema } from 'src/services/schemas';
import {
  listApiPath,
  readFilterValues,
  readPage,
  readPerPage,
  readSort,
  withFilters,
  withPage,
  withSort,
} from 'src/utils/listQuery';

import ListActions from './ListActions.tsx';

const NO_SELECTION: ReadonlySet<string> = new Set();

type Props = { descriptor: AnyResourceDescriptor; query: URLSearchParams };

/**
 * The list of a resource: its page, sort and filters live in the hash, so the list can be shared and the back
 * button works. Checkboxes and the bulk delete appear when the resource can be removed.
 */
function ResourceList({ descriptor, query }: Props) {
  const { name } = descriptor;
  const meta = useMeta();
  const filters = meta.filters[name];
  const defaultSort = meta.defaultSorts[name];
  const path = listApiPath(name, query);
  const list = useAdminQuery(path, listSchema);
  // kept with the path it was made on: another page, sort or filter shows none, and coming back shows it again
  const [selection, setSelection] = useState({ ids: NO_SELECTION, path });
  const selected = selection.path === path ? selection.ids : NO_SELECTION;
  // the result of the last action, shown until the list moves to another page, sort or filter
  const [notice, setNotice] = useState<{ path: string; text: string } | undefined>();
  const noticeText = notice?.path === path ? notice.text : undefined;
  const activeFilters = Object.keys(readFilterValues(query)).length;
  // closed on load and after applying, so the rows stay in view; the button shows the count of active filters
  const [showFilters, setShowFilters] = useState(false);

  const go = (next: URLSearchParams) => {
    navigate({ page: 'list', query: next, resource: name });
  };
  const page = readPage(query);
  // while loading, the current page keeps the pagination in place; under an error, 1 hides it
  const fallbackPageCount = list.error ? 1 : page;
  const pageCount = list.data ? Math.max(1, Math.ceil(list.data.total / readPerPage(query))) : fallbackPageCount;
  // what a removal deletes besides the document
  const removeNote = descriptor.removeNote ? ` ${descriptor.removeNote}` : '';
  const editable = descriptor.form !== undefined;
  const label = descriptor.label.toLowerCase();

  // why the table has no row; nothing under the error notice
  let empty: ReactNode = `No ${label} yet.`;
  if (list.error) {
    empty = null;
  } else if (list.data && list.data.total > 0) {
    // a page past the last one, as after deleting the whole last page
    empty = (
      <>
        Nothing on this page.{' '}
        <Button
          onClick={() => {
            go(withPage(query, pageCount));
          }}
          size="xs"
          variant="subtle"
        >
          Go to the last page
        </Button>
      </>
    );
  } else if (activeFilters > 0) {
    empty = (
      <>
        No {label} match these filters.{' '}
        <Button
          onClick={() => {
            go(withFilters(query, {}));
          }}
          size="xs"
          variant="subtle"
        >
          Clear filters
        </Button>
      </>
    );
  }

  const removeSelected = async () => {
    const { deleted } = await adminFetch(`/${name}/bulk-delete`, bulkDeleteSchema, {
      body: { ids: [...selected] },
      method: 'POST',
    });
    setSelection({ ids: NO_SELECTION, path });
    setNotice({ path, text: `${String(deleted)} deleted.` });
    list.reload();
  };

  return (
    <Page
      actions={
        <ListActions
          activeFilters={activeFilters}
          bulkDeleteButton={
            descriptor.canRemove && (
              <ConfirmButton
                confirm={`Do you really want to delete ${String(selected.size)} selected ${label}?${removeNote} This cannot be undone.`}
                confirmLabel={`Delete ${String(selected.size)}`}
                danger
                disabled={selected.size === 0}
                label={selected.size > 0 ? `Delete selection (${String(selected.size)})` : 'Delete selection'}
                onConfirm={removeSelected}
              />
            )
          }
          descriptor={descriptor}
          onActionDone={(text) => {
            setNotice({ path, text });
          }}
          onToggleFilters={() => {
            setShowFilters(!showFilters);
          }}
        />
      }
      subtitle={list.data ? `${String(list.data.total)} in total` : undefined}
      title={descriptor.label}
    >
      {showFilters && (
        <Filters
          filters={filters}
          key={JSON.stringify(readFilterValues(query))}
          labels={descriptor.filterLabels}
          onApply={(next) => {
            setShowFilters(false);
            go(next);
          }}
          optionLabels={descriptor.filterOptionLabels}
          query={query}
        />
      )}
      {noticeText && (
        <Notice
          onClose={() => {
            setNotice(undefined);
          }}
          tone="success"
        >
          {noticeText}
        </Notice>
      )}
      {list.error && (
        <Notice actions={<Button onClick={list.reload}>Try again</Button>} title="The list cannot load" tone="error">
          {list.error.message}
        </Notice>
      )}
      <DataTable<AdminDocument>
        columns={descriptor.columns}
        empty={empty}
        getRowId={(doc) => doc._id}
        isLoading={list.isLoading}
        onSort={(by) => {
          go(withSort(query, by, defaultSort));
        }}
        pagination={{
          onChange: (next) => {
            go(withPage(query, next));
          },
          page,
          pageCount,
        }}
        rowActions={(doc) => (
          <>
            <Button
              href={routeHref({ id: doc._id, listQuery: query, page: 'show', resource: name })}
              size="xs"
              variant="subtle"
            >
              Show
            </Button>
            {editable && (
              <Button
                href={routeHref({ id: doc._id, listQuery: query, page: 'edit', resource: name })}
                size="xs"
                variant="subtle"
              >
                Edit
              </Button>
            )}
          </>
        )}
        rows={list.data?.items ?? []}
        {...(descriptor.canRemove && {
          selection: {
            onChange: (ids) => {
              setSelection({ ids, path });
            },
            selected,
          },
        })}
        sort={readSort(query, defaultSort)}
      />
    </Page>
  );
}

export default ResourceList;
