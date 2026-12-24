import { describe, expect, it } from 'vitest';

import type { Route } from './route';

import { parseHash, routeHref } from './route';

const ROUTES: [hash: string, route: Route][] = [
  ['#/', { page: 'dashboard' }],
  ['#/bans', { page: 'list', query: new URLSearchParams(), resource: 'bans' }],
  [
    '#/messages?page=2&filters.responseId=R_LLM',
    { page: 'list', query: new URLSearchParams('page=2&filters.responseId=R_LLM'), resource: 'messages' },
  ],
  ['#/bans/new', { page: 'new', resource: 'bans' }],
  ['#/semantic-caches/64b7f0', { id: '64b7f0', page: 'show', resource: 'semantic-caches' }],
  ['#/llm-limiters/64b7f0/edit', { id: '64b7f0', page: 'edit', resource: 'llm-limiters' }],
  [
    '#/bans/64b7f0?filters.type=IP&page=2',
    { id: '64b7f0', listQuery: new URLSearchParams('filters.type=IP&page=2'), page: 'show', resource: 'bans' },
  ],
  [
    '#/bans/64b7f0/edit?sortBy=value',
    { id: '64b7f0', listQuery: new URLSearchParams('sortBy=value'), page: 'edit', resource: 'bans' },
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
