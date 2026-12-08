import type { ShowPropertyProps } from 'adminjs';

import React, { useMemo } from 'react';
import { darkStyles } from 'react-json-view-lite';

import { restructureObject } from '../../utils/restructureObject/index.ts';
import JsonSection from './JsonSection.tsx';

function JsonDocument({ record }: Pick<ShowPropertyProps, 'record'>) {
  const obj = useMemo(() => restructureObject(record.params), [record.params]);
  console.info(record.params);
  console.info(JSON.stringify(record.params));

  return <JsonSection data={obj} style={darkStyles} />;
}

export default JsonDocument;
