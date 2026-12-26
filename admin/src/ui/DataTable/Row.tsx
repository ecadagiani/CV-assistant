import type { ReactNode } from 'react';

import { Checkbox, Group, Table } from '@mantine/core';

import Value from 'src/ui/Value';
import { withToggled } from 'src/utils/withToggled';

import type { Column, Selection } from './types';

const NUMERIC_CELL = { style: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }, ta: 'right' } as const;

type RowProps<Item> = {
  actions: ReactNode;
  columns: readonly Column<Item>[];
  id: string;
  index: number;
  item: Item;
  selection: Selection | undefined;
};

function Row<Item>({ actions, columns, id, index, item, selection }: RowProps<Item>) {
  const isSelected = selection?.selected.has(id) === true;
  return (
    <Table.Tr {...(isSelected && { bg: 'var(--mantine-primary-color-light)' })}>
      {selection && (
        <Table.Td>
          <Checkbox
            aria-label={`Select ${id}`}
            checked={isSelected}
            onChange={() => {
              selection.onChange(withToggled(selection.selected, id));
            }}
          />
        </Table.Td>
      )}
      {columns.map(({ label, numeric, value }) => (
        <Table.Td key={label} {...(numeric && NUMERIC_CELL)}>
          <Value value={value(item, index)} />
        </Table.Td>
      ))}
      {actions && (
        <Table.Td>
          <Group gap={4} justify="flex-end" wrap="nowrap">
            {actions}
          </Group>
        </Table.Td>
      )}
    </Table.Tr>
  );
}

export default Row;
