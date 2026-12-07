import { ValueGroup } from '@adminjs/design-system';
import _ from 'lodash';
import PropTypes from 'prop-types';
import React, { useMemo } from 'react';

import { restructureObject } from '../../utils/restructureObject/index.js';
import JsonSection from './JsonSection';

function JsonProperties({ property, record, where }) {
  const obj = useMemo(() => restructureObject(record.params), [record.params]);

  if (where === 'list') {
    return <JsonSection data={_.get(obj, property.path)} />;
  }
  return (
    <ValueGroup label={property.label}>
      <JsonSection data={_.get(obj, property.path)} />
    </ValueGroup>
  );
}

JsonProperties.propTypes = {
  property: PropTypes.shape({
    label: PropTypes.string,
    path: PropTypes.string,
  }).isRequired,
  record: PropTypes.shape({
    params: PropTypes.object,
  }).isRequired,
  where: PropTypes.string,
};

export default JsonProperties;
