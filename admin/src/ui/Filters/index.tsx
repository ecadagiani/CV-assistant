import type { SubmitEvent } from 'react';

import { SimpleGrid } from '@mantine/core';
import { useState } from 'react';

import type { AdminFilterType } from '@cv-assistant/contract/admin.ts';

import Button from 'src/ui/Button';
import Panel from 'src/ui/Panel';
import { isObjectId, readFilters, withFilters } from 'src/utils/listQuery';

import FilterInput from './FilterInput';

type FiltersProps = {
  filters: Record<string, AdminFilterType>;
  /** By path, like the filters. A filter without a label shows its path. */
  labels?: Record<string, string> | undefined;
  /** Receives the query of the filtered list, back on its first page. */
  onApply: (query: URLSearchParams) => void;
  /** The labels of the values of a filter, by path, then by value. */
  optionLabels?: Record<string, Readonly<Record<string, string>>> | undefined;
  /** The query of the list. The form starts from its filters. */
  query: URLSearchParams;
};

/** The form that filters a list. */
function Filters({ filters, labels = {}, onApply, optionLabels = {}, query }: FiltersProps) {
  const [values, setValues] = useState(() => readFilters(query));
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const invalidIds = Object.entries(values)
    .filter(([path, value]) => filters[path] === 'id' && value !== '' && !isObjectId(value))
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
            <Button type="submit" variant="primary">
              Apply filters
            </Button>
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
