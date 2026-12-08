import React from 'react';
import { defaultStyles, JsonView } from 'react-json-view-lite';

interface JsonSectionProps {
  data: object | undefined;
  style?: typeof defaultStyles | undefined;
}

function JsonSection({ data, style = defaultStyles }: JsonSectionProps) {
  if (!data) return null;
  return (
    <section className="json-section">
      <JsonView
        data={data}
        shouldExpandNode={(_level, value: unknown) =>
          !!value &&
          (Array.isArray(value) ? value.length > 0 : typeof value === 'object' && Object.keys(value).length > 0)
        }
        style={style}
      />
    </section>
  );
}

export default JsonSection;
