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
  const filters = useMeta().filters[name];
  const path = listApiPath(name, query);
  const list = useAdminQuery(path, listSchema);
  // the selection belongs to the page it was made on: another page, sort or filter starts empty
  const [selection, setSelection] = useState({ ids: NO_SELECTION, path });
  const selected = selection.path === path ? selection.ids : NO_SELECTION;
  // the result of the last action, shown until the list moves to another page, sort or filter
  const [notice, setNotice] = useState<{ path: string; text: string } | undefined>();
  const noticeText = notice?.path === path ? notice.text : undefined;
  const activeFilters = Object.keys(readFilterValues(query)).length;
  const [showFilters, setShowFilters] = useState(activeFilters > 0);

  const go = (next: URLSearchParams) => {
    navigate({ page: 'list', query: next, resource: name });
  };
  const page = readPage(query);
  const pageCount = list.data ? Math.max(1, Math.ceil(list.data.total / readPerPage(query))) : page;
  // what a removal deletes besides the document
  const removeNote = descriptor.removeNote ? ` ${descriptor.removeNote}` : '';
  const editable = descriptor.form !== undefined;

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
          descriptor={descriptor}
          onActionDone={(text) => {
            setNotice({ path, text });
          }}
          onToggleFilters={() => {
            setShowFilters(!showFilters);
          }}
          removeSelection={
            descriptor.canRemove && (
              <ConfirmButton
                confirm={`Do you really want to delete ${String(selected.size)} selected ${descriptor.label.toLowerCase()}?${removeNote} This cannot be undone.`}
                confirmLabel={`Delete ${String(selected.size)}`}
                danger
                disabled={selected.size === 0}
                label={selected.size > 0 ? `Delete selection (${String(selected.size)})` : 'Delete selection'}
                onConfirm={removeSelected}
              />
            )
          }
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
          onApply={go}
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
        empty={
          activeFilters > 0 ? (
            <>
              No {descriptor.label.toLowerCase()} match these filters.{' '}
              <Button
                onClick={() => {
                  go(new URLSearchParams());
                }}
                size="xs"
                variant="subtle"
              >
                Clear filters
              </Button>
            </>
          ) : (
            `No ${descriptor.label.toLowerCase()} yet.`
          )
        }
        getRowId={(doc) => doc._id}
        isLoading={list.isLoading}
        onSort={(by) => {
          go(withSort(query, by));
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
            <Button href={routeHref({ id: doc._id, page: 'show', resource: name })} size="xs" variant="subtle">
              Show
            </Button>
            {editable && (
              <Button href={routeHref({ id: doc._id, page: 'edit', resource: name })} size="xs" variant="subtle">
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
        sort={readSort(query)}
      />
    </Page>
  );
}

export default ResourceList;
