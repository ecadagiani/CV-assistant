import type { EditPropertyProps } from 'adminjs';

import { FormGroup, FormMessage, Input } from '@adminjs/design-system';
import { PropertyLabel, useTranslation } from 'adminjs';
import React, { useState } from 'react';

import { restructureObject } from '../../utils/restructureObject/index.ts';

// https://github.com/SoftwareBrothers/adminjs/blob/master/src/frontend/components/property-type/textarea/edit.tsx

/** The text of the property: a nested value is found through the dotted keys, a non-string one is written as JSON. */
function getPropertyText(params: Record<string, unknown>, path: string): string {
  // if the property is not found, may be it's nested, so restructure the object
  const v = params[path] === undefined ? restructureObject(params)[path] : params[path];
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
}

function MixedPropertiesEdit({ onChange, property, record }: EditPropertyProps) {
  const { tm } = useTranslation();
  // The text being typed, until the blur hands it to the form of AdminJS: null shows the record's value
  const [draft, setDraft] = useState<null | string>(null);
  const value = draft ?? getPropertyText(record.params, property.path);
  const error = record.errors[property.path];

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
          setDraft(null);
        }}
        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
          setDraft(e.target.value);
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
