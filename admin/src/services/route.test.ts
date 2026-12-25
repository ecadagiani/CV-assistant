import { describe, expect, it } from 'vitest';

import type { Route } from './route';

import { parseHash, routeHref } from './route';

const ROUTES: [hash: string, route: Route][] = [
  ['#/', { page: 'dashboard' }],
  ['#/bans', { collection: 'bans', page: 'list', query: new URLSearchParams() }],
  [
    '#/messages?page=2&filters.responseId=R_LLM',
    { collection: 'messages', page: 'list', query: new URLSearchParams('page=2&filters.responseId=R_LLM') },
  ],
  ['#/bans/new', { collection: 'bans', page: 'new' }],
  ['#/semantic-caches/64b7f0', { collection: 'semantic-caches', id: '64b7f0', page: 'show' }],
  ['#/llm-limiters/64b7f0/edit', { collection: 'llm-limiters', id: '64b7f0', page: 'edit' }],
  [
    '#/bans/64b7f0?filters.type=IP&page=2',
    { collection: 'bans', id: '64b7f0', listQuery: new URLSearchParams('filters.type=IP&page=2'), page: 'show' },
  ],
  [
    '#/bans/64b7f0/edit?sortBy=value',
    { collection: 'bans', id: '64b7f0', listQuery: new URLSearchParams('sortBy=value'), page: 'edit' },
  ],
];

describe('parseHash', () => {
  it.each(ROUTES)('should read the route of %s', (hash, route) => {
    expect(parseHash(hash)).toStrictEqual(route);
  });

  it.each(['', '#', '#/unknown', '#/bans/64b7f0/edit/more', '#/bans/64b7f0/remove', '#/bans/%'])(
    'should lead to the dashboard when the hash is "%s"',
    (hash) => {
      expect(parseHash(hash)).toStrictEqual({ page: 'dashboard' });
    },
  );
});

describe('routeHref', () => {
  it.each(ROUTES)('should write %s', (hash, route) => {
    expect(routeHref(route)).toBe(hash);
  });
});
