import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AdminMeta } from '@cv-assistant/contract/admin.ts';

import { MetaContext } from 'src/hooks/useMeta';
import { getDescriptor } from 'src/resources';

import { renderWithTheme } from '../../../test/renderWithTheme.tsx';
import ResourceList from './index.tsx';

const META: AdminMeta = {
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

  it('says that a list without document is empty', async () => {
    answer(200, { items: [], total: 0 });
    renderList('');

    expect(await screen.findByText('No bans yet.')).toBeDefined();
  });
});
