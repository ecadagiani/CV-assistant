import type { ReactNode } from 'react';

import { Box, Checkbox, Group, LoadingOverlay, Pagination, Paper, Table, Text } from '@mantine/core';

import type { SortDirection } from 'src/utils/listQuery';

import SortHeader from './SortHeader.tsx';

const NUMERIC_CELL = { style: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }, ta: 'right' } as const;

export type Column<Row> = {
  header: string;
  /** A count or an amount: right-aligned with tabular figures, so the digits line up. */
  numeric?: true;
  render: (row: Row) => ReactNode;
  /** The path the column sorts by when its header is clicked; not sortable without it. */
  sortBy?: string;
};

type Props<Row> = {
  columns: readonly Column<Row>[];
  /** Shown instead of the rows when there is none: why, and the action that fills the list. */
  empty: ReactNode;
  getRowId: (row: Row) => string;
  /** Covers the rows with a spinner, keeping the layout. */
  isLoading?: boolean;
  onSort?: (by: string) => void;
  pagination?: { onChange: (page: number) => void; page: number; pageCount: number };
  /** Low-weight links or buttons at the end of each row. */
  rowActions?: (row: Row) => ReactNode;
  rows: readonly Row[];
  /** Adds a checkbox to each row, and one to the header that toggles the page. */
  selection?: { onChange: (selected: ReadonlySet<string>) => void; selected: ReadonlySet<string> };
  sort?: { by: string; direction: SortDirection } | undefined;
};

/**
 * A page of rows with sortable headers, optional checkboxes and row actions, and the pagination under it.
 */
function DataTable<Row>(props: Props<Row>) {
  const { columns, empty, getRowId, isLoading = false, onSort, pagination, rowActions, rows, selection, sort } = props;
  const ids = rows.map(getRowId);
  const selectedOnPage = ids.filter((id) => selection?.selected.has(id)).length;
  const toggle = (id: string) => {
    if (!selection) return;
    const next = new Set(selection.selected);
    if (!next.delete(id)) next.add(id);
    selection.onChange(next);
  };
  const columnCount = columns.length + (selection ? 1 : 0) + (rowActions ? 1 : 0);

  return (
    // a table nested in the field of a page keeps its own wrapping: an id or a number stays on one line
    <Paper style={{ overflowWrap: 'normal', whiteSpace: 'normal' }} withBorder>
      <Box pos="relative">
        <LoadingOverlay visible={isLoading} zIndex={1} />
        <Table.ScrollContainer minWidth={800}>
          <Table highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                {selection && (
                  <Table.Th w={40}>
                    <Checkbox
                      aria-label="Select every row of the page"
                      checked={ids.length > 0 && selectedOnPage === ids.length}
                      indeterminate={selectedOnPage > 0 && selectedOnPage < ids.length}
                      onChange={() => {
                        selection.onChange(new Set(selectedOnPage === ids.length ? [] : ids));
                      }}
                    />
                  </Table.Th>
                )}
                {columns.map((column) => (
                  <SortHeader
                    key={column.header}
                    numeric={column.numeric === true}
                    onSort={onSort}
                    sort={sort}
                    sortBy={column.sortBy}
                  >
                    {column.header}
                  </SortHeader>
                ))}
                {rowActions && <Table.Th aria-label="Actions" />}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((row) => {
                const id = getRowId(row);
                return (
                  <Table.Tr key={id} {...(selection?.selected.has(id) && { bg: 'var(--mantine-primary-color-light)' })}>
                    {selection && (
                      <Table.Td>
                        <Checkbox
                          aria-label={`Select ${id}`}
                          checked={selection.selected.has(id)}
                          onChange={() => {
                            toggle(id);
                          }}
                        />
                      </Table.Td>
                    )}
                    {columns.map((column) => (
                      <Table.Td key={column.header} {...(column.numeric && NUMERIC_CELL)}>
                        {column.render(row)}
                      </Table.Td>
                    ))}
                    {rowActions && (
                      <Table.Td>
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          {rowActions(row)}
                        </Group>
                      </Table.Td>
                    )}
                  </Table.Tr>
                );
              })}
              {rows.length === 0 && (
                <Table.Tr>
                  <Table.Td colSpan={columnCount}>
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
          <Text c="dimmed" size="sm">
            Page {pagination.page} of {pagination.pageCount}
          </Text>
          <Pagination onChange={pagination.onChange} total={pagination.pageCount} value={pagination.page} />
        </Group>
      )}
    </Paper>
  );
}

export default DataTable;
