import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';

import { listQuerySchema } from './listQuery.ts';

const ID = '64b7f0c2a1b2c3d4e5f60718';

const schema = listQuerySchema({
  computedFilters: {
    isError: {
      queries: { false: { responseId: { $ne: 'R_ERROR' } }, true: { responseId: 'R_ERROR' } },
      type: 'boolean',
    },
  },
  defaultSort: { by: 'createdAt', direction: 'desc' },
  filters: {
    active: 'boolean',
    conversation: 'id',
    count: 'number',
    createdAt: 'date',
    key: 'text',
    responseId: { enum: ['R_ERROR', 'R_LLM'] },
  },
  listFields: ['key', 'createdAt'],
  model: mongoose.model('ListQueryTest', new mongoose.Schema({})),
  name: 'bans',
});

describe('listQuerySchema', () => {
  it('should read the first 20 documents in the default order when the query is empty', () => {
    const query = schema.parse({});

    expect(query).toStrictEqual({ filter: {}, limit: 20, skip: 0, sort: { _id: -1, createdAt: -1 } });
  });

  it('should skip the pages before the one that the query asks for', () => {
    const query = schema.parse({ page: '3', perPage: '10' });

    expect(query).toMatchObject({ limit: 10, skip: 20 });
  });

  it('should read 100 documents at most when the query asks for more', () => {
    const query = schema.parse({ page: '3', perPage: '500' });

    expect(query).toMatchObject({ limit: 100, skip: 200 });
  });

  it('should break the ties by id when the query sorts by another field', () => {
    const { sort } = schema.parse({ direction: 'asc', sortBy: 'key' });

    expect(Object.entries(sort)).toStrictEqual([
      ['key', 1],
      ['_id', 1],
    ]);
  });

  it('should sort by id alone when the query asks for it', () => {
    const { sort } = schema.parse({ sortBy: '_id' });

    expect(sort).toStrictEqual({ _id: -1 });
  });

  it.each([
    ['filters.active', 'true', { active: true }],
    ['filters.active', 'false', { active: false }],
    ['filters.conversation', ID, { conversation: new mongoose.Types.ObjectId(ID) }],
    ['filters.count', '-2.5', { count: -2.5 }],
    ['filters.createdAt.from', '2026-11-01', { createdAt: { $gte: new Date('2026-11-01T00:00:00Z') } }],
    ['filters.createdAt.to', '2026-11-30', { createdAt: { $lt: new Date('2026-12-01T00:00:00Z') } }],
    ['filters.key', 'a.b(', { key: { $options: 'i', $regex: String.raw`a\.b\(` } }],
    ['filters.responseId', 'R_LLM', { responseId: 'R_LLM' }],
    ['filters.isError', 'true', { responseId: 'R_ERROR' }],
    ['filters.isError', 'false', { responseId: { $ne: 'R_ERROR' } }],
  ])('should filter the documents when the query holds %s=%s', (name, value, condition) => {
    const { filter } = schema.parse({ [name]: value });

    expect(filter).toStrictEqual({ $and: [condition] });
  });

  it('should apply both filters when they bear on the same field', () => {
    const { filter } = schema.parse({ 'filters.isError': 'true', 'filters.responseId': 'R_LLM' });

    expect(filter).toStrictEqual({ $and: [{ responseId: 'R_LLM' }, { responseId: 'R_ERROR' }] });
  });

  it.each([
    'direction',
    'filters.active',
    'filters.conversation',
    'filters.createdAt.from',
    'filters.key',
    'page',
    'sortBy',
  ])('should ignore %s when it is empty', (name) => {
    const query = schema.parse({ [name]: '' });

    expect(query).toStrictEqual({ filter: {}, limit: 20, skip: 0, sort: { _id: -1, createdAt: -1 } });
  });

  it.each([
    ['an unknown parameter', { foo: 'bar' }],
    ['a filter on an undeclared path', { 'filters.secret': 'x' }],
    ['a repeated parameter, which Express reads as an array', { page: ['1', '2'] }],
    ['an operator, which Express reads as an object', { 'filters.key': { $ne: 'x' } }],
    ['an invalid id', { 'filters.conversation': '123' }],
    ['a value outside the enumeration', { 'filters.responseId': 'R_OTHER' }],
    ['a boolean other than true or false', { 'filters.active': 'yes' }],
    ['a computed filter other than its values', { 'filters.isError': 'yes' }],
    ['an invalid date', { 'filters.createdAt.from': '2026-13-01' }],
    ['a number that is not one', { 'filters.count': '12abc' }],
    ['a page of 0', { page: '0' }],
    ['a negative perPage', { perPage: '-5' }],
    ['a sort on an undeclared path', { sortBy: 'secret' }],
    ['an unknown direction', { direction: 'up' }],
  ])('should refuse %s', (_case, query) => {
    expect(schema.safeParse(query).success).toBe(false);
  });
});
