import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';

import type { AdminResource } from '../resources/types.ts';

import { listQuerySchema } from './listQuery.ts';

const RESOURCE: AdminResource = {
  computedFilters: {
    isError: {
      toQuery: (value) => ({ responseId: value === 'true' ? 'R_ERROR' : { $ne: 'R_ERROR' } }),
      type: 'boolean',
    },
  },
  defaultSort: { by: 'createdAt', direction: 'desc' },
  filters: {
    _id: 'id',
    active: 'boolean',
    count: 'number',
    createdAt: 'date',
    key: 'text',
    responseId: { enum: ['R_ERROR', 'R_LLM'] },
  },
  listFields: ['key', 'createdAt'],
  model: mongoose.model('ListQueryTest', new mongoose.Schema({})),
  name: 'bans',
};

const parse = (query: Record<string, unknown>) => listQuerySchema(RESOURCE).safeParse(query);

describe('listQuerySchema', () => {
  it('reads an empty query as the first page of 20, in the default order', () => {
    expect(parse({}).data).toStrictEqual({ filter: {}, limit: 20, skip: 0, sort: { _id: -1, createdAt: -1 } });
  });

  it('reads the page, caps perPage at 100, and sorts by a declared path then by _id', () => {
    expect(parse({ direction: 'asc', page: '3', perPage: '500', sortBy: 'key' }).data).toStrictEqual({
      filter: {},
      limit: 100,
      skip: 200,
      sort: { _id: 1, key: 1 },
    });
    expect(Object.keys(parse({ sortBy: 'key' }).data?.sort ?? {})).toStrictEqual(['key', '_id']);
    expect(parse({ sortBy: '_id' }).data?.sort).toStrictEqual({ _id: -1 });
  });

  it('turns each filter type into its condition', () => {
    const id = new mongoose.Types.ObjectId().toString();

    const { filter } =
      parse({
        'filters._id': id,
        'filters.active': 'false',
        'filters.count': '-2.5',
        'filters.createdAt.from': '2026-11-01',
        'filters.createdAt.to': '2026-11-30',
        'filters.key': 'a.b(',
        'filters.responseId': 'R_LLM',
      }).data ?? {};

    expect(filter).toStrictEqual({
      $and: [
        { _id: new mongoose.Types.ObjectId(id) },
        { active: false },
        { count: -2.5 },
        { createdAt: { $gte: new Date('2026-11-01T00:00:00.000Z'), $lt: new Date('2026-12-01T00:00:00.000Z') } },
        { key: { $options: 'i', $regex: 'a\\.b\\(' } },
        { responseId: 'R_LLM' },
      ],
    });
  });

  it('combines a computed filter and a direct filter on the same path with $and', () => {
    expect(parse({ 'filters.isError': 'true', 'filters.responseId': 'R_LLM' }).data?.filter).toStrictEqual({
      $and: [{ responseId: 'R_LLM' }, { responseId: 'R_ERROR' }],
    });
  });

  it('reads a date range open on one side', () => {
    expect(parse({ 'filters.createdAt.to': '2026-11-30' }).data?.filter).toStrictEqual({
      $and: [{ createdAt: { $lt: new Date('2026-12-01T00:00:00.000Z') } }],
    });
  });

  it('ignores an empty value', () => {
    const empty = { direction: '', 'filters._id': '', 'filters.active': '', 'filters.key': '', page: '', sortBy: '' };

    expect(parse(empty).data).toStrictEqual(parse({}).data);
  });

  it.each([
    ['an unknown parameter', { foo: 'bar' }],
    ['a filter on an undeclared path', { 'filters.secret': 'x' }],
    ['a repeated parameter, parsed as an array', { page: ['1', '2'] }],
    ['an operator, parsed as an object', { 'filters.key': { $ne: 'x' } }],
    ['an invalid id', { 'filters._id': '123' }],
    ['a value outside the enumeration', { 'filters.responseId': 'R_OTHER' }],
    ['a boolean other than true or false', { 'filters.active': 'yes' }],
    ['an invalid date', { 'filters.createdAt.from': '2026-13-01' }],
    ['a number that is not one', { 'filters.count': '12abc' }],
    ['a page of 0', { page: '0' }],
    ['a negative perPage', { perPage: '-5' }],
    ['a sort on an undeclared path', { sortBy: 'secret' }],
    ['an unknown direction', { direction: 'up' }],
  ])('refuses %s', (_case, query) => {
    expect(parse(query).success).toBe(false);
  });
});
