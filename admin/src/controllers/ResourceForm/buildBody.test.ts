import { describe, expect, it } from 'vitest';

import type { FormField } from 'src/resources';

import { buildBody } from './buildBody.ts';

const FORM: FormField[] = [
  { input: 'text', label: 'Key', name: 'key', required: true },
  { input: 'textarea', label: 'Description', name: 'description' },
];
const OPTIONAL_FORM: FormField[] = [
  { input: 'number', label: 'Limit', name: 'limit' },
  { input: 'select', label: 'Type', name: 'type', options: { IP: 'IP address' } },
  { input: 'json', label: 'Data', name: 'data' },
  { input: 'mixed', label: 'Value', name: 'value' },
];
const STORED = { data: '{}', limit: '3', type: 'IP', value: '42' };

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

  it('refuses an edit that empties a number, a select or a JSON field, which it could not send', () => {
    expect(buildBody(OPTIONAL_FORM, { ...STORED, data: ' ', limit: '', type: '' }, STORED)).toStrictEqual({
      body: {},
      errors: { data: 'Cannot be empty: type [] for an empty list', limit: 'Required', type: 'Required' },
    });
  });

  it('sends an emptied setting value as 0', () => {
    expect(buildBody(OPTIONAL_FORM, { ...STORED, value: '' }, STORED)).toStrictEqual({
      body: { value: 0 },
      errors: {},
    });
  });

  it('sends nothing for an unchanged edit', () => {
    expect(buildBody(OPTIONAL_FORM, STORED, STORED)).toStrictEqual({ body: {}, errors: {} });
  });

  it('leaves an empty optional number out of a new document', () => {
    expect(buildBody(OPTIONAL_FORM, { data: '', limit: '', type: '', value: 'x' })).toStrictEqual({
      body: { value: 'x' },
      errors: {},
    });
  });
});
