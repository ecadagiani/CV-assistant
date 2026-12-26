import { describe, expect, it } from 'vitest';

import { settings } from './settings';

describe('settings', () => {
  it.each([
    [false, 'false'],
    [25000, '25000'],
    ['42', '"42"'],
    ['provider:model', 'provider:model'],
    [null, 'null'],
    [{ topK: 4 }, { topK: 4 }],
  ])('should show the value %j on its page as %j, for its type to be seen', (value, shown) => {
    const field = settings.sections[0]?.fields.find(({ label }) => label === 'Value');

    expect(field?.value({ _id: '64b7f0', key: 'SAMPLE', value })).toStrictEqual(shown);
  });
});
