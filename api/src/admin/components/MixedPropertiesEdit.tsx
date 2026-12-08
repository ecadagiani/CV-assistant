import type { EditPropertyProps } from 'adminjs';

import { FormGroup, FormMessage, Input } from '@adminjs/design-system';
import { PropertyLabel, useTranslation } from 'adminjs';
import React, { useEffect, useMemo, useState } from 'react';

import { restructureObject } from '../../utils/restructureObject/index.ts';

// https://github.com/SoftwareBrothers/adminjs/blob/master/src/frontend/components/property-type/textarea/edit.tsx

function MixedPropertiesEdit({ onChange, property, record }: EditPropertyProps) {
  const { tm } = useTranslation();

  const propValue = useMemo(() => {
    let params: Record<string, unknown> = record.params;
    if (params[property.path] === undefined) {
      // if the property is not found, may be it's nested, so restructure the object
      params = restructureObject(record.params);
    }
    const v = params[property.path];
    if (v === undefined) {
      return '';
    }
    if (typeof v === 'string') {
      return v;
    }
    try {
      return JSON.stringify(v);
    } catch {
      // eslint-disable-next-line @typescript-eslint/no-base-to-string -- last resort for a value JSON cannot write
      return String(v);
    }
  }, [record.params, property.path]);
  const [value, setValue] = useState(propValue);
  const error = record.errors[property.path];

  useEffect(() => {
    setValue(propValue);
  }, [propValue]);

  return (
    <FormGroup error={Boolean(error)}>
      <PropertyLabel property={property} />
      <Input
        as="textarea"
        disabled={property.isDisabled}
        id={property.path}
        name={property.path}
        onBlur={() => {
          onChange(property.path, value);
        }}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
          setValue(e.target.value);
        }}
        rows={(value.match(/\n/g) ?? []).length + 1}
        value={value}
        {...property.props}
      />
      <FormMessage>{error && tm(error.message, property.resourceId)}</FormMessage>
    </FormGroup>
  );
}

export default MixedPropertiesEdit;
