import type { ReactNode } from 'react';

import { Box, Group, LoadingOverlay, Pagination, Paper, Table } from '@mantine/core';

import type { AdminSort } from '@cv-assistant/contract/admin.ts';

import Caption from 'src/ui/Caption';

import type { Column, Selection } from './types';

import ColumnHeader from './ColumnHeader';
import Row from './Row';
import SelectAll from './SelectAll';

type Identified = { _id?: string | undefined };

type DataTableProps<Item> = {
  columns: readonly Column<Item>[];
  /** Takes the place of the rows when there is none. */
  empty: ReactNode;
  /** Covers the rows with a spinner. */
  isLoading?: boolean;
  onSort?: (by: string) => void;
  pagination?: { onChange: (page: number) => void; page: number; pageCount: number } | undefined;
  /** The links at the end of a row. */
  rowActions?: (item: Item) => ReactNode;
  rows: readonly Item[];
  selection?: Selection | undefined;
  sort?: AdminSort;
};

/** The id of a row, or its position: a part of an old document can lack an id. */
const rowId = ({ _id }: Identified, index: number) => _id ?? String(index);

/** Documents in rows, with what their screen asks for: a sort, a selection, links, pages. */
function DataTable<Item extends Identified>({
  columns,
  empty,
  isLoading = false,
  onSort,
  pagination,
  rowActions,
  rows,
  selection,
  sort,
}: DataTableProps<Item>) {
  return (
    // in the field of a page, which wraps anywhere, an id or a number still stays on one line
    <Paper style={{ overflowWrap: 'normal', whiteSpace: 'normal' }} withBorder>
      <Box pos="relative">
        <LoadingOverlay visible={isLoading} zIndex={1} />
        <Table.ScrollContainer minWidth={800}>
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                {selection && <SelectAll ids={rows.map(rowId)} selection={selection} />}
                {columns.map(({ label, numeric, sortBy }) => (
                  <ColumnHeader
                    key={label}
                    label={label}
                    numeric={numeric}
                    onSort={onSort}
                    sort={sort}
                    sortBy={sortBy}
                  />
                ))}
                {rowActions && <Table.Th aria-label="Actions" />}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((item, index) => (
                <Row
                  actions={rowActions?.(item)}
                  columns={columns}
                  id={rowId(item, index)}
                  index={index}
                  item={item}
                  key={rowId(item, index)}
                  selection={selection}
                />
              ))}
              {rows.length === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={columns.length + (selection ? 1 : 0) + (rowActions ? 1 : 0)}>
                    <Box mih={80} py="xl" ta="center">
                      {!isLoading && empty}
                    </Box>
                  </Table.Td>
                </Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Box>
      {pagination && pagination.pageCount > 1 && (
        <Group justify="space-between" p="sm">
          <Caption>
            Page {pagination.page} of {pagination.pageCount}
          </Caption>
          <Pagination onChange={pagination.onChange} total={pagination.pageCount} value={pagination.page} />
        </Group>
      )}
    </Paper>
  );
}

export default DataTable;
