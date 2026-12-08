import type { ShowPropertyProps } from 'adminjs';

import { ValueGroup } from '@adminjs/design-system';
import _ from 'lodash';
import React, { useMemo } from 'react';

import { restructureObject } from '../../utils/restructureObject/index.ts';
import JsonSection from './JsonSection.tsx';

type JsonPropertiesProps = { where?: string } & Pick<ShowPropertyProps, 'property' | 'record'>;

function JsonProperties({ property, record, where }: JsonPropertiesProps) {
  const obj = useMemo(() => restructureObject(record.params), [record.params]);
  // The value at the path of the property: JsonSection shows nothing for one that is not an object
  const data = _.get(obj, property.path) as object | undefined;

  if (where === 'list') {
    return <JsonSection data={data} />;
  }
  return (
    <ValueGroup label={property.label}>
      <JsonSection data={data} />
    </ValueGroup>
  );
}

export default JsonProperties;
