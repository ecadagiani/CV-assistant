import type { ReactNode } from 'react';

import { Group, Table, Text, UnstyledButton } from '@mantine/core';

import type { SortDirection } from 'src/utils/listQuery';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;
const ARROWS = { asc: '▲', desc: '▼' } as const;

type Props = {
  children: ReactNode;
  /** Right-aligned, above a column of numbers. */
  numeric: boolean;
  onSort: ((by: string) => void) | undefined;
  sort: { by: string; direction: SortDirection } | undefined;
  /** The path of the column; a plain header without it. */
  sortBy: string | undefined;
};

/**
 * A column header that sorts the list by its path on click, with an arrow on the sorted column.
 */
function SortHeader({ children, numeric, onSort, sort, sortBy }: Props) {
  const align = numeric ? 'right' : undefined;
  if (sortBy === undefined || !onSort) return <Table.Th ta={align}>{children}</Table.Th>;
  const direction = sort?.by === sortBy ? sort.direction : undefined;
  return (
    <Table.Th aria-sort={direction ? ARIA_SORT[direction] : 'none'} ta={align}>
      <UnstyledButton
        fw={700}
        fz="sm"
        onClick={() => {
          onSort(sortBy);
        }}
      >
        <Group gap={4} justify={numeric ? 'flex-end' : undefined} wrap="nowrap">
          {children}
          <Text component="span" size="xs" {...(!direction && { c: 'dimmed' })}>
            {direction ? ARROWS[direction] : '↕'}
          </Text>
        </Group>
      </UnstyledButton>
    </Table.Th>
  );
}

export default SortHeader;
