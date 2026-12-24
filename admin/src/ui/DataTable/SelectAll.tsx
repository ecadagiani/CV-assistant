import { Checkbox, Table } from '@mantine/core';

import type { Selection } from './types';

/** The checkbox that selects every row of the page, or none. */
function SelectAll({ ids, selection }: { ids: readonly string[]; selection: Selection }) {
  const selectedCount = ids.filter((id) => selection.selected.has(id)).length;
  const isEveryRowSelected = selectedCount === ids.length;
  return (
    <Table.Th w={40}>
      <Checkbox
        aria-label="Select every row of the page"
        checked={isEveryRowSelected && ids.length > 0}
        indeterminate={selectedCount > 0 && !isEveryRowSelected}
        onChange={() => {
          selection.onChange(new Set(isEveryRowSelected ? [] : ids));
        }}
      />
    </Table.Th>
  );
}

export default SelectAll;
