import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { AdminSetting } from '@cv-assistant/contract/admin.ts';

import Theme from 'src/components/Theme';

import settings from './settings.tsx';

const ID = '64b7f0c2a1b2c3d4e5f60718';

const valueColumn = settings.columns.find((column) => column.header === 'Value');
const valueField = settings.sections[0]?.fields.find((field) => field.label === 'Value');

/** The text of the Value column and of the Value field of a setting. */
function renderValue(value: unknown) {
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the id key of MongoDB
  const setting: AdminSetting = { _id: ID, key: 'SAMPLE_KEY', value };
  const { unmount } = render(
    <Theme>
      <div data-testid="cell">{valueColumn?.render(setting)}</div>
      <div data-testid="field">{valueField?.render(setting)}</div>
    </Theme>,
  );
  const texts = { cell: screen.getByTestId('cell').textContent, field: screen.getByTestId('field').textContent };
  unmount();
  return texts;
}

describe('settings', () => {
  it('shows a value with its type, as the form reads it', () => {
    expect(renderValue(false)).toStrictEqual({ cell: 'false', field: 'false' });
    expect(renderValue(25000)).toStrictEqual({ cell: '25000', field: '25000' });
    expect(renderValue('42')).toStrictEqual({ cell: '"42"', field: '"42"' });
    expect(renderValue('provider:model')).toStrictEqual({ cell: 'provider:model', field: 'provider:model' });
    expect(renderValue(null)).toStrictEqual({ cell: 'null', field: 'null' });
    expect(renderValue(undefined)).toStrictEqual({ cell: '—', field: '—' });
  });

  it('shows an object as compact JSON in the list and indented JSON on its page', () => {
    expect(renderValue({ topK: 4 })).toStrictEqual({ cell: '{"topK":4}', field: '{\n  "topK": 4\n}' });
  });
});
