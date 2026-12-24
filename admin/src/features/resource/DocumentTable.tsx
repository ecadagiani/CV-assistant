import type { AdminListResponse } from '@cv-assistant/contract/admin.ts';
import type { AdminQuery } from 'src/hooks/useAdminQuery';
import type { AnyResourceDescriptor } from 'src/resources/descriptor';
import type { AdminDocument } from 'src/services/schemas';
import type { Selection } from 'src/ui/DataTable/types';

import { useMeta } from 'src/hooks/useMeta';
import { listRoute, navigate, routeHref } from 'src/services/route';
import Button from 'src/ui/Button';
import DataTable from 'src/ui/DataTable';
import { countPages, readPage, readSort, withPage, withSort } from 'src/utils/listQuery';

import EmptyList from './EmptyList';

type DocumentTableProps = {
  descriptor: AnyResourceDescriptor;
  list: AdminQuery<AdminListResponse<AdminDocument>>;
  query: URLSearchParams;
  selection: Selection | undefined;
};

/** The rows of a list: its headers sort it, and each row links to the page and to the form of its document. */
function DocumentTable({ descriptor, list, query, selection }: DocumentTableProps) {
  const { columns, form, label, name } = descriptor;
  const defaultSort = useMeta().defaultSorts[name];
  const { data } = list;

  const page = readPage(query);
  // the pager keeps its place while the list loads
  const pageCount = data ? countPages(data.total, query) : page;
  const showPage = (next: number) => {
    navigate(listRoute(name, withPage(query, next)));
  };

  return (
    <DataTable
      columns={columns}
      empty={data && <EmptyList label={label.toLowerCase()} query={query} resource={name} total={data.total} />}
      isLoading={list.isLoading}
      onSort={(by) => {
        navigate(listRoute(name, withSort(query, by, defaultSort)));
      }}
      pagination={list.error ? undefined : { onChange: showPage, page, pageCount }}
      rowActions={({ _id: id }) => (
        <>
          <Button href={routeHref({ id, listQuery: query, page: 'show', resource: name })} size="xs" variant="subtle">
            Show
          </Button>
          {form && (
            <Button href={routeHref({ id, listQuery: query, page: 'edit', resource: name })} size="xs" variant="subtle">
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
