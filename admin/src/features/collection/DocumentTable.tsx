import type { AdminListResponse } from '@cv-assistant/contract/admin.ts';
import type { AnyCollectionDescriptor } from 'src/collections/descriptor';
import type { AdminQuery } from 'src/hooks/useAdminQuery';
import type { AdminDocument } from 'src/services/schemas';
import type { Selection } from 'src/ui/DataTable/types';

import { useMeta } from 'src/hooks/useMeta';
import { listRoute, navigate, routeHref } from 'src/services/route';
import Button from 'src/ui/Button';
import DataTable from 'src/ui/DataTable';
import { countPages, readPage, readSort, withPage, withSort } from 'src/utils/listQuery';

import EmptyList from './EmptyList';

type DocumentTableProps = {
  descriptor: AnyCollectionDescriptor;
  list: AdminQuery<AdminListResponse<AdminDocument>>;
  query: URLSearchParams;
  selection: Selection;
};

/** The rows of a list: its headers sort it, and each row links to the page and to the form of its document. */
function DocumentTable({ descriptor, list, query, selection }: DocumentTableProps) {
  const { columns, form, label, name } = descriptor;
  const defaultSort = useMeta().defaultSorts[name];
  const { data } = list;

  const page = readPage(query);
  // the pager keeps its place while the list loads
  const pageCount = data ? countPages(data.total, query) : page;
  const goToPage = (next: number) => {
    navigate(listRoute(name, withPage(query, next)));
  };

  return (
    <DataTable
      columns={columns}
      empty={data && <EmptyList collection={name} label={label.toLowerCase()} query={query} total={data.total} />}
      isLoading={list.isLoading}
      onSort={(by) => {
        navigate(listRoute(name, withSort(query, by, defaultSort)));
      }}
      pagination={list.error ? undefined : { onChange: goToPage, page, pageCount }}
      rowActions={({ _id: id }) => (
        <>
          <Button href={routeHref({ collection: name, id, listQuery: query, page: 'show' })} size="xs" variant="subtle">
            Show
          </Button>
          {form && (
            <Button
              href={routeHref({ collection: name, id, listQuery: query, page: 'edit' })}
              size="xs"
              variant="subtle"
            >
              Edit
            </Button>
          )}
        </>
      )}
      rows={data?.items ?? []}
      selection={selection}
      sort={readSort(query, defaultSort)}
    />
  );
}

export default DocumentTable;
