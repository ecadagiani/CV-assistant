import React, { useState } from 'react';
import Select from 'react-select';

import type { DayIds } from './multipleLineRows.ts';

import ChartCard from './ChartCard.tsx';
import { getAllIds, getMultipleLineRows } from './multipleLineRows.ts';

type IdOption = {
  label: string;
  value: string;
};

type ChartCardMultipleLineProps = {
  cumulative?: boolean | undefined;
  data?: DayIds[] | undefined;
  title: string;
};

export function ChartCardMultipleLine({ cumulative = false, data = [], title }: ChartCardMultipleLineProps) {
  // The ids the user picked: null until the user picks, which shows every id
  const [selection, setSelection] = useState<null | readonly IdOption[]>(null);

  const selectOptions = getAllIds(data).map((id) => ({ label: id, value: id }));
  const selectValue = selection ?? selectOptions;
  const chartData = getMultipleLineRows(
    data,
    selectValue.map((option) => option.value),
    cumulative,
  );

  return (
    <ChartCard
      boxWidth={[1, 1]}
      chartType="LineChart"
      controllers={
        <Select
          isClearable
          isMulti
          name="IDs"
          onChange={(v) => {
            setSelection(v);
          }}
          options={selectOptions}
          value={selectValue}
        />
      }
      data={chartData}
      options={{
        curveType: 'function',
        legend: { position: 'bottom' },
      }}
      title={title}
      type="chart"
    />
  );
}

export default ChartCardMultipleLine;
