import { Group, Table, Text, UnstyledButton } from '@mantine/core';

import type { AdminSort } from '@cv-assistant/contract/admin.ts';

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;
const ARROWS = { asc: '▲', desc: '▼' } as const;

type ColumnHeaderProps = {
  label: string;
  numeric: true | undefined;
  onSort: ((by: string) => void) | undefined;
  sort: AdminSort | undefined;
  sortBy: string | undefined;
};

/** The name of a column, which sorts the rows when the column has a path to sort by. */
function ColumnHeader({ label, numeric, onSort, sort, sortBy }: ColumnHeaderProps) {
  const align = numeric && 'right';
  if (sortBy === undefined || !onSort) return <Table.Th ta={align}>{label}</Table.Th>;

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
        <Group gap={4} justify={numeric && 'flex-end'} wrap="nowrap">
          {label}
          <Text component="span" size="xs" {...(!direction && { c: 'dimmed' })}>
            {direction ? ARROWS[direction] : '↕'}
          </Text>
        </Group>
      </UnstyledButton>
    </Table.Th>
  );
}

export default ColumnHeader;
