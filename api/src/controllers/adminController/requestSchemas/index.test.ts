import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';

import { bulkDeleteBody, hasOperatorKey, loginBody, mixedValue } from './index.ts';

describe('hasOperatorKey', () => {
  it.each([[{ $where: 'sleep(1000)' }], [{ nested: { deeper: [{ $gt: 1 }] } }], [[1, [{ $set: {}, ok: true }]]]])(
    'finds the $ key of %j',
    (value) => {
      expect(hasOperatorKey(value)).toBe(true);
    },
  );

  it.each([[42], ['$not a key'], [null], [[1, 'a', { key: 'x$' }]], [{ a: { b: { c: ['$x'] } } }]])(
    'finds no $ key in %j',
    (value) => {
      expect(hasOperatorKey(value)).toBe(false);
    },
  );

  it('walks a deeply nested value without overflowing the stack', () => {
    let value: unknown = { $deep: true };
    for (let i = 0; i < 100_000; i++) value = [value];

    expect(hasOperatorKey(value)).toBe(true);
  });
});

describe('mixedValue', () => {
  it('accepts any JSON value without a $ key, and refuses one with it', () => {
    expect(mixedValue.safeParse({ list: [1, 'two'] }).success).toBe(true);
    expect(mixedValue.safeParse({ list: [{ $ne: 1 }] }).success).toBe(false);
  });
});

describe('loginBody', () => {
  it('accepts exactly two strings', () => {
    expect(loginBody.safeParse({ password: 'p', username: 'u' }).success).toBe(true);
    expect(loginBody.safeParse({ password: 'p', role: 'admin', username: 'u' }).success).toBe(false);
    expect(loginBody.safeParse({ password: { $ne: '' }, username: 'u' }).success).toBe(false);
  });
});

describe('bulkDeleteBody', () => {
  const id = () => new mongoose.Types.ObjectId().toString();

  it('accepts from 1 to 100 ids', () => {
    expect(bulkDeleteBody.safeParse({ ids: [id()] }).success).toBe(true);
    expect(bulkDeleteBody.safeParse({ ids: Array.from({ length: 100 }, id) }).success).toBe(true);
  });

  it.each([
    ['no id', { ids: [] }],
    ['101 ids', { ids: Array.from({ length: 101 }, id) }],
    ['an invalid id', { ids: ['not-an-id'] }],
    ['an operator', { ids: [{ $ne: null }] }],
  ])('refuses %s', (_case, body) => {
    expect(bulkDeleteBody.safeParse(body).success).toBe(false);
  });
});
