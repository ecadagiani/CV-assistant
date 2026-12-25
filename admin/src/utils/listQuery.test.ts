import { describe, expect, it } from 'vitest';

import {
  countFilters,
  countPages,
  isObjectId,
  listPath,
  readFilters,
  readPage,
  readSort,
  withFilters,
  withPage,
  withSort,
} from './listQuery';

const NEWEST_FIRST = { by: 'createdAt', direction: 'desc' } as const;
const BY_KEY = { by: 'key', direction: 'asc' } as const;

describe('isObjectId', () => {
  it.each([
    ['64b7f0c2a1b2c3d4e5f60718', true],
    ['64b7f0c2', false],
    ['64b7f0c2a1b2c3d4e5f6071z', false],
  ])('should tell whether %s is an id of MongoDB: %s', (text, isId) => {
    expect(isObjectId(text)).toBe(isId);
  });
});

describe('readPage', () => {
  it.each([
    ['page=3', 3],
    ['', 1],
    ['page=-2', 1],
    ['page=abc', 1],
  ])('should read the page of "%s" as %d', (search, page) => {
    expect(readPage(new URLSearchParams(search))).toBe(page);
  });
});

describe('countPages', () => {
  it.each([
    { pages: 3, search: '', total: 45 }, // 20 a page by default
    { pages: 1, search: 'perPage=50', total: 45 },
    { pages: 1, search: '', total: 0 },
  ])('should give $pages to $total documents when the query is "$search"', ({ pages, search, total }) => {
    expect(countPages(total, new URLSearchParams(search))).toBe(pages);
  });
});

describe('readSort', () => {
  it('should read the sort of the query', () => {
    const query = new URLSearchParams('sortBy=type&direction=asc');

    expect(readSort(query, NEWEST_FIRST)).toStrictEqual({ by: 'type', direction: 'asc' });
  });

  it('should give the default sort when the query has none', () => {
    expect(readSort(new URLSearchParams(), BY_KEY)).toStrictEqual({ by: 'key', direction: 'asc' });
  });
});

describe('withSort', () => {
  it.each([
    { by: 'type', next: 'sortBy=type&direction=desc', search: '' },
    { by: 'type', next: 'sortBy=type&direction=asc', search: 'sortBy=type&direction=desc' },
    { by: 'type', next: 'sortBy=type&direction=desc', search: 'sortBy=type&direction=asc' },
    { by: 'value', next: 'sortBy=value&direction=desc', search: 'sortBy=type&direction=asc' },
    { by: 'createdAt', next: 'sortBy=createdAt&direction=asc', search: '' },
  ])('should give "$next" when "$search" is sorted by $by', ({ by, next, search }) => {
    expect(withSort(new URLSearchParams(search), by, NEWEST_FIRST).toString()).toBe(next);
  });

  it('should go back to the first page', () => {
    const sorted = withSort(new URLSearchParams('page=4'), 'type', NEWEST_FIRST);

    expect(sorted.get('page')).toBeNull();
  });
});

describe('withPage', () => {
  it('should ask for the page', () => {
    expect(withPage(new URLSearchParams('sortBy=type'), 3).toString()).toBe('sortBy=type&page=3');
  });

  it('should leave the first page out', () => {
    expect(withPage(new URLSearchParams('sortBy=type&page=3'), 1).toString()).toBe('sortBy=type');
  });
});

describe('withFilters', () => {
  it('should replace the filters, without the empty ones', () => {
    const query = new URLSearchParams('filters.value=old&filters.active=true');

    const filtered = withFilters(query, { 'createdAt.from': '2026-11-01', type: 'IP', value: ' ' });

    expect(filtered.toString()).toBe('filters.createdAt.from=2026-11-01&filters.type=IP');
  });

  it('should keep the sort and the size of the pages', () => {
    const query = new URLSearchParams('sortBy=type&direction=asc&perPage=50&filters.type=IP');

    expect(withFilters(query, {}).toString()).toBe('sortBy=type&direction=asc&perPage=50');
  });

  it('should go back to the first page', () => {
    expect(withFilters(new URLSearchParams('page=2'), { type: 'IP' }).toString()).toBe('filters.type=IP');
  });
});

describe('readFilters', () => {
  it('should read the filled filters by their path', () => {
    const query = new URLSearchParams('page=2&filters.createdAt.from=2026-11-01&filters.type=IP&filters.value=');

    expect(readFilters(query)).toStrictEqual({ 'createdAt.from': '2026-11-01', type: 'IP' });
  });
});

describe('countFilters', () => {
  it('should count the filled filters', () => {
    expect(countFilters(new URLSearchParams('page=2&filters.type=IP&filters.value='))).toBe(1);
  });
});

describe('listPath', () => {
  it.each([
    ['page=2', '/bans?page=2&perPage=20'],
    ['perPage=50', '/bans?perPage=50'],
    ['page=abc&perPage=0&filters.type=IP', '/bans?perPage=20&filters.type=IP'],
  ])('should turn "%s" into %s', (search, path) => {
    expect(listPath('bans', new URLSearchParams(search))).toBe(path);
  });
});
