import { describe, expect, it } from 'vitest';

import { bulkDeleteBodySchema, hasOperatorKey, loginBodySchema, valueWithoutOperator } from './index.ts';

const ID = '64b7f0c2a1b2c3d4e5f60718';

describe('hasOperatorKey', () => {
  it.each([[{ $where: 'sleep(1000)' }], [{ nested: { deeper: [{ $gt: 1 }] } }], [[1, [{ $set: {}, ok: true }]]]])(
    'should be true when the value is %j',
    (value) => {
      expect(hasOperatorKey(value)).toBe(true);
    },
  );

  it.each([[42], ['$not a key'], [null], [[1, 'a', { price$: '$x' }]], [{ a: { b: { c: ['$x'] } } }]])(
    'should be false when the value is %j',
    (value) => {
      expect(hasOperatorKey(value)).toBe(false);
    },
  );

  it('should not overflow the stack when the value is deeply nested', () => {
    const value: unknown = JSON.parse(`${'['.repeat(100_000)}{"$deep":true}${']'.repeat(100_000)}`);

    expect(hasOperatorKey(value)).toBe(true);
  });
});

describe('valueWithoutOperator', () => {
  it('should refuse a value when it holds an operator', () => {
    expect(valueWithoutOperator.safeParse({ list: [{ $ne: 1 }] }).success).toBe(false);
  });

  it('should accept any other JSON value', () => {
    expect(valueWithoutOperator.safeParse({ list: [1, 'two'] }).success).toBe(true);
  });
});

describe('loginBodySchema', () => {
  it('should accept a username with a password', () => {
    expect(loginBodySchema.safeParse({ password: 'p', username: 'u' }).success).toBe(true);
  });

  it.each([
    [{ password: 'p', role: 'admin', username: 'u' }],
    [{ password: { $ne: '' }, username: 'u' }],
    [{ username: 'u' }],
  ])('should refuse %j', (body) => {
    expect(loginBodySchema.safeParse(body).success).toBe(false);
  });
});

describe('bulkDeleteBodySchema', () => {
  it.each([1, 100])('should accept the body when it holds %i ids', (count) => {
    const ids = Array<string>(count).fill(ID);

    expect(bulkDeleteBodySchema.safeParse({ ids }).success).toBe(true);
  });

  it.each([
    ['no id', []],
    ['101 ids', Array<string>(101).fill(ID)],
    ['an invalid id', ['not-an-id']],
    ['an operator', [{ $ne: null }]],
  ])('should refuse the body when it holds %s', (_case, ids) => {
    expect(bulkDeleteBodySchema.safeParse({ ids }).success).toBe(false);
  });
});
