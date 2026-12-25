import { describe, expect, it } from 'vitest';

import type { FormField } from 'src/collections/descriptor';

import { buildBody, newDrafts, toDrafts } from './drafts';

const FIELDS: FormField[] = [
  { input: 'text', label: 'Key', name: 'key', required: true },
  { input: 'number', label: 'Limit', name: 'limit' },
  { input: 'json', label: 'Data', name: 'data' },
];

describe('newDrafts', () => {
  it('should start each field from its default value', () => {
    const drafts = newDrafts([
      { defaultValue: 'true', input: 'boolean', label: 'Active', name: 'active' },
      { input: 'text', label: 'Value', name: 'value' },
    ]);

    expect(drafts).toStrictEqual({ active: 'true', value: '' });
  });
});

describe('toDrafts', () => {
  it('should start each field from the document, empty when it lacks one', () => {
    expect(toDrafts(FIELDS, { data: [1], key: 'SAMPLE' })).toStrictEqual({
      data: '[\n  1\n]',
      key: 'SAMPLE',
      limit: '',
    });
  });
});

describe('buildBody', () => {
  it('should leave out the optional fields that a new document lacks', () => {
    expect(buildBody(FIELDS, { data: '', key: 'SAMPLE', limit: '' })).toStrictEqual({ body: { key: 'SAMPLE' } });
  });

  it('should refuse a new document when a required field is blank', () => {
    expect(buildBody(FIELDS, { data: '', key: '  ', limit: '5' })).toStrictEqual({ errors: { key: 'Required' } });
  });

  it('should refuse a draft that cannot be read', () => {
    expect(buildBody(FIELDS, { data: '{oops', key: 'SAMPLE', limit: '5' })).toStrictEqual({
      errors: { data: 'Invalid JSON' },
    });
  });

  it('should keep only the fields that changed when the document exists', () => {
    const stored = { data: '[]', key: 'SAMPLE', limit: '5' };

    expect(buildBody(FIELDS, { ...stored, limit: '6' }, stored)).toStrictEqual({ body: { limit: 6 } });
  });

  it('should accept a required field that an old document already lacked', () => {
    const stored = { data: '[]', key: '', limit: '5' };

    expect(buildBody(FIELDS, { ...stored, limit: '6' }, stored)).toStrictEqual({ body: { limit: 6 } });
  });

  it('should refuse to empty the fields of a stored document', () => {
    const stored = { data: '[]', key: 'SAMPLE', limit: '5' };

    expect(buildBody(FIELDS, { data: '', key: '', limit: '' }, stored)).toStrictEqual({
      errors: { data: 'Cannot be empty: type [] for an empty list', key: 'Required', limit: 'Required' },
    });
  });
});
