import type { SubmitEvent } from 'react';

import { Button, SimpleGrid } from '@mantine/core';
import { useState } from 'react';

import type { AdminFilterType } from '@cv-assistant/contract/admin.ts';

import Panel from 'src/components/Panel';
import { isObjectId, readFilterValues, withFilters } from 'src/utils/listQuery';

import FilterInput from './FilterInput.tsx';

type Props = {
  /** The filters of the resource, from GET /api/admin/meta, keyed by path. */
  filters: Record<string, AdminFilterType>;
  /** The label of a filter, keyed by path: "Response ID" for responseId. A filter without one shows its path. */
  labels?: Record<string, string> | undefined;
  /** Called with the list parameters of the new filters, back on the first page. */
  onApply: (query: URLSearchParams) => void;
  /** The labels of the values of an enum filter, keyed by path then value: { type: { IP: 'IP address' } }. */
  optionLabels?: Record<string, Readonly<Record<string, string>>> | undefined;
  /** The current list parameters. The draft starts from them: give a new `key` when they change. */
  query: URLSearchParams;
};

/**
 * The filter form of a list: one field per filter of the resource, applied together on submit.
 */
function Filters({ filters, labels = {}, onApply, optionLabels = {}, query }: Props) {
  const [values, setValues] = useState(() => readFilterValues(query));
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const invalidIds = Object.entries(filters)
    .filter(([path, type]) => type === 'id' && values[path] && !isObjectId(values[path]))
    .map(([path]) => path);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    setHasSubmitted(true);
    if (invalidIds.length === 0) onApply(withFilters(query, values));
  };

  return (
    <form onSubmit={submit}>
      <Panel
        footer={
          <>
            <Button
              onClick={() => {
                onApply(withFilters(query, {}));
              }}
              variant="subtle"
            >
              Clear
            </Button>
            <Button type="submit">Apply filters</Button>
          </>
        }
      >
        <SimpleGrid cols={{ base: 1, sm: 2, xl: 3 }} spacing="md" verticalSpacing="sm">
          {Object.entries(filters).map(([path, type]) => (
            <FilterInput
              error={hasSubmitted && invalidIds.includes(path) ? 'An id has 24 hexadecimal characters' : undefined}
              key={path}
              label={labels[path] ?? path}
              onChange={(key, value) => {
                setValues({ ...values, [key]: value });
              }}
              optionLabels={optionLabels[path]}
              path={path}
              type={type}
              values={values}
            />
          ))}
        </SimpleGrid>
      </Panel>
    </form>
  );
}

export default Filters;
