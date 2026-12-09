import { describe, expect, it } from 'vitest';

import {
  isObjectId,
  listApiPath,
  readFilterValues,
  readPage,
  readSort,
  withFilters,
  withPage,
  withSort,
} from './listQuery.ts';

const query = (search: string) => new URLSearchParams(search);
const BY_DATE = { by: 'createdAt', direction: 'desc' } as const;
const BY_KEY = { by: 'key', direction: 'asc' } as const;

describe('listQuery', () => {
  it('reads the page and the sort, with their defaults', () => {
    expect(readPage(query(''))).toBe(1);
    expect(readPage(query('page=3'))).toBe(3);
    expect(readPage(query('page=-2'))).toBe(1);
    expect(readSort(query(''), BY_DATE)).toStrictEqual(BY_DATE);
    expect(readSort(query('sortBy=type&direction=asc'), BY_DATE)).toStrictEqual({ by: 'type', direction: 'asc' });
  });

  it('sorts descending first, then flips the direction of the same column, back to page 1', () => {
    const first = withSort(query('page=4'), 'type', BY_DATE);
    expect(first.toString()).toBe('sortBy=type&direction=desc');
    expect(withSort(first, 'type', BY_DATE).toString()).toBe('sortBy=type&direction=asc');
    expect(withSort(withSort(first, 'type', BY_DATE), 'value', BY_DATE).toString()).toBe('sortBy=value&direction=desc');
  });

  it('flips the default sort at the first click on its column, as its header shows it', () => {
    expect(withSort(query(''), 'createdAt', BY_DATE).toString()).toBe('sortBy=createdAt&direction=asc');
    expect(withSort(query(''), 'key', BY_KEY).toString()).toBe('sortBy=key&direction=desc');
  });

  it('replaces the filters, keeps the sort, and leaves page 1 out of the hash', () => {
    const before = query('page=2&sortBy=type&direction=asc&filters.value=old&filters.active=true');
    const after = withFilters(before, { 'createdAt.from': '2026-11-01', type: 'IP', value: ' ' });

    expect(after.toString()).toBe('sortBy=type&direction=asc&filters.createdAt.from=2026-11-01&filters.type=IP');
    expect(readFilterValues(after)).toStrictEqual({ 'createdAt.from': '2026-11-01', type: 'IP' });
    expect(withPage(after, 3).get('page')).toBe('3');
  });

  it('adds the default page size to the API path only, and drops an invalid page', () => {
    expect(listApiPath('bans', query('page=2'))).toBe('/bans?page=2&perPage=20');
    expect(listApiPath('bans', query('perPage=50'))).toBe('/bans?perPage=50');
    expect(listApiPath('bans', query('page=abc&perPage=0&filters.type=IP'))).toBe('/bans?perPage=20&filters.type=IP');
  });

  it('tells a MongoDB id', () => {
    expect(isObjectId('64b7f0c2a1b2c3d4e5f60718')).toBe(true);
    expect(isObjectId('64b7f0c2')).toBe(false);
  });
});
