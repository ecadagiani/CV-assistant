import { describe, expect, it } from 'vitest';

import { SAMPLE_META } from '../../test/sampleMeta';
import { metaSchema, showDocumentSchema } from './schemas';

describe('metaSchema', () => {
  it('should refuse an answer that lacks a collection', () => {
    expect(metaSchema.safeParse({ ...SAMPLE_META, filters: {} }).success).toBe(false);
  });
});

describe('showDocumentSchema', () => {
  it('should accept an old document that lacks the fields of its model', () => {
    expect(showDocumentSchema.parse({ _id: '64b7f0', formerField: 1 })).toStrictEqual({
      _id: '64b7f0',
      formerField: 1,
    });
  });

  it('should refuse a document without an id', () => {
    expect(showDocumentSchema.safeParse({ key: 'SAMPLE' }).success).toBe(false);
  });
});
