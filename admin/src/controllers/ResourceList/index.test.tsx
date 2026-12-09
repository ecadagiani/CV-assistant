import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AdminMeta } from '@cv-assistant/contract/admin.ts';

import { MetaContext } from 'src/hooks/useMeta';
import { getDescriptor } from 'src/resources';

import { DEFAULT_SORTS } from '../../../test/defaultSorts.ts';
import { renderWithTheme } from '../../../test/renderWithTheme.tsx';
import ResourceList from './index.tsx';

const META: AdminMeta = {
  defaultSorts: DEFAULT_SORTS,
  filters: {
    bans: { active: 'boolean', type: { enum: ['COUNTRY', 'IP', 'IP_REGEX'] }, value: 'text' },
    conversations: {},
    knowledges: {},
    'llm-limiters': {},
    messages: {},
    'semantic-caches': {},
    settings: {},
    users: {},
  },
  frontUrl: 'http://localhost:3000',
};

const bans = getDescriptor('bans');
const ID = '64b7f0c2a1b2c3d4e5f60718';

/** A fetch that answers every call with this status and body. */
function answer(status: number, body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))),
  );
}

function renderList(query: string) {
  return renderWithTheme(
    <MetaContext value={META}>
      <ResourceList descriptor={bans} query={new URLSearchParams(query)} />
    </MetaContext>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = '';
});

describe('ResourceList', () => {
  it('starts with the filters closed, even when one is active, and closes them once applied', async () => {
    answer(200, { items: [], total: 0 });
    renderList('filters.type=IP');

    expect(await screen.findByText('No bans match these filters.')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Apply filters' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Filters (1)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));

    expect(window.location.hash).toBe('#/bans?filters.type=IP');
    expect(screen.queryByRole('button', { name: 'Apply filters' })).toBeNull();
  });

  it('offers the last page on a page past it', async () => {
    answer(200, { items: [], total: 45 });
    renderList('page=99');

    expect(await screen.findByText('Nothing on this page.')).toBeDefined();
    expect(screen.queryByText('No bans yet.')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Go to the last page' }));

    expect(window.location.hash).toBe('#/bans?page=3');
  });

  it('shows the error of a list without the empty text', async () => {
    answer(400, { error: 'Unknown sort' });
    renderList('sortBy=nope');

    expect(await screen.findByText('The list cannot load')).toBeDefined();
    expect(screen.queryByText('No bans yet.')).toBeNull();
  });

  it('hides the pagination of a list in error, whatever its page', async () => {
    answer(500, { error: 'Internal error' });
    renderList('page=3');

    expect(await screen.findByText('The list cannot load')).toBeDefined();
    expect(screen.queryByText(/^Page \d+ of/)).toBeNull();
  });

  it('clears the filters from the empty state, keeping the sort and the page size', async () => {
    answer(200, { items: [], total: 0 });
    renderList('filters.type=IP&sortBy=value&direction=asc&perPage=50&page=2');

    fireEvent.click(await screen.findByRole('button', { name: 'Clear filters' }));

    expect(window.location.hash).toBe('#/bans?sortBy=value&direction=asc&perPage=50');
  });

  it('shows the default sort on its header, and flips it at the first click', async () => {
    answer(200, { items: [], total: 0 });
    renderList('filters.type=IP');

    const header = await screen.findByRole('columnheader', { name: /^Created at/ });
    expect(header.getAttribute('aria-sort')).toBe('descending');
    expect(screen.getByRole('columnheader', { name: /^Value/ }).getAttribute('aria-sort')).toBe('none');
    fireEvent.click(screen.getByRole('button', { name: /^Created at/ }));

    expect(window.location.hash).toBe('#/bans?filters.type=IP&sortBy=createdAt&direction=asc');
  });

  it('opens a document with the query of the list, its way back', async () => {
    answer(200, { items: [{ _id: ID, type: 'IP', value: '1.2.3.4' }], total: 1 });
    renderList('filters.type=IP&page=2');

    expect((await screen.findByRole('link', { name: 'Show' })).getAttribute('href')).toBe(
      `#/bans/${ID}?filters.type=IP&page=2`,
    );
    expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe(
      `#/bans/${ID}/edit?filters.type=IP&page=2`,
    );
  });

  it('says that a list without document is empty', async () => {
    answer(200, { items: [], total: 0 });
    renderList('');

    expect(await screen.findByText('No bans yet.')).toBeDefined();
  });
});
