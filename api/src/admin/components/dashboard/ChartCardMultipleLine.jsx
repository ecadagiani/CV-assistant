import PropTypes from 'prop-types';
import React, { useMemo, useState } from 'react';
import Select from 'react-select';

import ChartCard from './ChartCard';

export function ChartCardMultipleLine({ cumulative = false, data = [], title }) {
  const [selectValue, setSelectValue] = useState([]);

  const allIds = useMemo(() => {
    const setIds = new Set();
    data.forEach((o) => {
      Object.keys(o.ids || {}).forEach((k) => setIds.add(k));
    });
    return Array.from(setIds);
  }, [data]);

  const selectOptions = useMemo(() => {
    const options = allIds.map((id) => ({ label: id, value: id }));
    setSelectValue((v) => (v.length ? v : options));
    return options;
  }, [allIds]);

  const chartData = useMemo(() => {
    const idsToUse = selectValue.map((v) => v.value);

    if (!cumulative) {
      return [['Date', ...idsToUse], ...data.map((o) => [o.date, ...idsToUse.map((id) => (o.ids || {})[id] || 0)])];
    }

    const result = data.reduce(
      ({ cumulativeIds, list }, { date, ids }) => {
        if (ids) {
          // update the cumulative values
          allIds.forEach((id) => {
            cumulativeIds[id] = (cumulativeIds[id] || 0) + (ids[id] || 0);
          });
        }
        // return the new values
        return {
          cumulativeIds,
          list: [...list, [date, ...idsToUse.map((id) => cumulativeIds[id] || 0)]],
        };
      },
      { cumulativeIds: {}, list: [] },
    );

    return [['Date', ...idsToUse], ...result.list];
  }, [selectValue, data, allIds, cumulative]);

  return (
    <ChartCard
      boxWidth={[1, 1]}
      chartType="LineChart"
      controllers={
        <Select
          isClearable
          isMulti
          name="IDs"
          onChange={(v) => setSelectValue(v)}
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

ChartCardMultipleLine.propTypes = {
  cumulative: PropTypes.bool,
  data: PropTypes.arrayOf(
    PropTypes.shape({
      date: PropTypes.string,
      ids: PropTypes.objectOf(PropTypes.number),
    }),
  ),
  title: PropTypes.string.isRequired,
};

export default ChartCardMultipleLine;
