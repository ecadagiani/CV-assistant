import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { Route } from './useRoute.ts';

import useRoute, { listRouteOf, navigate, parseHash, routeHref } from './useRoute.ts';

const ID = '64b7f0c2a1b2c3d4e5f60718';

afterEach(() => {
  window.location.hash = '';
});

describe('parseHash and routeHref', () => {
  const routes: [string, Route][] = [
    ['#/', { page: 'dashboard' }],
    ['#/bans', { page: 'list', query: new URLSearchParams(), resource: 'bans' }],
    [
      '#/messages?page=2&filters.responseId=R_LLM&filters.createdAt.from=2026-11-01',
      {
        page: 'list',
        query: new URLSearchParams('page=2&filters.responseId=R_LLM&filters.createdAt.from=2026-11-01'),
        resource: 'messages',
      },
    ],
    ['#/bans/new', { page: 'new', resource: 'bans' }],
    [`#/semantic-caches/${ID}`, { id: ID, page: 'show', resource: 'semantic-caches' }],
    [`#/llm-limiters/${ID}/edit`, { id: ID, page: 'edit', resource: 'llm-limiters' }],
    [
      `#/bans/${ID}?filters.type=IP&page=2`,
      { id: ID, listQuery: new URLSearchParams('filters.type=IP&page=2'), page: 'show', resource: 'bans' },
    ],
    [
      `#/bans/${ID}/edit?sortBy=value`,
      { id: ID, listQuery: new URLSearchParams('sortBy=value'), page: 'edit', resource: 'bans' },
    ],
  ];

  it.each(routes)('reads %s and writes it back', (hash, route) => {
    expect(parseHash(hash)).toStrictEqual(route);
    expect(routeHref(route)).toBe(hash);
  });

  it.each(['', '#', '#/unknown', '#/bans/x/y/z', `#/bans/${ID}/remove`])('leads %s to the dashboard', (hash) => {
    expect(parseHash(hash)).toStrictEqual({ page: 'dashboard' });
  });
});

describe('listRouteOf', () => {
  it('leads a document back to the list it was opened from, else to the whole list', () => {
    const fromList = parseHash(`#/bans/${ID}?filters.type=IP&page=2`);
    if (fromList.page !== 'show') throw new Error('a show route');

    expect(routeHref(listRouteOf(fromList))).toBe('#/bans?filters.type=IP&page=2');
    expect(routeHref(listRouteOf({ resource: 'bans' }))).toBe('#/bans');
  });
});

describe('useRoute', () => {
  it('renders the new route at each change of the hash', () => {
    const { result } = renderHook(() => useRoute());
    expect(result.current).toStrictEqual({ page: 'dashboard' });

    act(() => {
      navigate({ id: ID, page: 'show', resource: 'bans' });
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    expect(window.location.hash).toBe(`#/bans/${ID}`);
    expect(result.current).toStrictEqual({ id: ID, page: 'show', resource: 'bans' });
  });
});
