import { describe, expect, it } from 'vitest';

import type { FormField } from 'src/resources';

import { buildBody } from './buildBody.ts';

const FORM: FormField[] = [
  { input: 'text', label: 'Key', name: 'key', required: true },
  { input: 'textarea', label: 'Description', name: 'description' },
];

describe('buildBody', () => {
  it('refuses a new document whose required field is empty or blank', () => {
    expect(buildBody(FORM, { description: '', key: '  ' })).toStrictEqual({
      body: { description: '' },
      errors: { key: 'Required' },
    });
  });

  it('lets an edit leave out a required field that an old document lacks', () => {
    expect(buildBody(FORM, { description: 'New', key: '' }, { description: '', key: '' })).toStrictEqual({
      body: { description: 'New' },
      errors: {},
    });
  });

  it('refuses an edit that empties a required field', () => {
    expect(buildBody(FORM, { description: '', key: '' }, { description: '', key: 'LIMIT' }).errors).toStrictEqual({
      key: 'Required',
    });
  });
});
