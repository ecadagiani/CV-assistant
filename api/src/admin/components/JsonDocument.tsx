import type { ShowPropertyProps } from 'adminjs';

import React from 'react';
import { darkStyles } from 'react-json-view-lite';

import { restructureObject } from '../../utils/restructureObject/index.ts';
import JsonSection from './JsonSection.tsx';

function JsonDocument({ record }: Pick<ShowPropertyProps, 'record'>) {
  const obj = restructureObject(record.params);
  return <JsonSection data={obj} style={darkStyles} />;
}

export default JsonDocument;
