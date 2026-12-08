import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { renderWithTheme } from '../../test/renderWithTheme.tsx';
import SemanticCacheNearest from './semanticCacheNearest.tsx';

const ID = '64b7f0c2a1b2c3d4e5f60718';
const NEIGHBOUR_ID = '64b7f0c2a1b2c3d4e5f60719';

/** A fetch that answers every call with the same response. */
function answer(status: number, body: unknown) {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>(() =>
    Promise.resolve(new Response(JSON.stringify(body), { status })),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SemanticCacheNearest', () => {
  it('loads the nearest caches only on demand, each linked to its page', async () => {
    const fetchMock = answer(200, {
      // eslint-disable-next-line @typescript-eslint/naming-convention -- the id key of MongoDB
      nearest: [{ _id: NEIGHBOUR_ID, question: 'Which languages are spoken?', score: 0.0123456 }],
      totalTokens: 7,
    });
    renderWithTheme(<SemanticCacheNearest id={ID} />);
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Load' }));

    expect(await screen.findByText('Which languages are spoken?')).toBeDefined();
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`/api/admin/semantic-caches/${ID}/nearest`);
    // a table cell names the cache by the end of its id, the whole id in its tooltip
    const link = screen.getByRole('link', { name: '…e5f60719' });
    expect(link.getAttribute('href')).toBe(`#/semantic-caches/${NEIGHBOUR_ID}`);
    expect(link.getAttribute('title')).toBe(NEIGHBOUR_ID);
    expect(screen.getByText('0.01235')).toBeDefined();
    expect(screen.getByText('Embedding the question took 7 tokens.')).toBeDefined();
  });

  it('shows why the neighbours cannot load', async () => {
    answer(400, { error: 'The semantic cache has no question' });
    renderWithTheme(<SemanticCacheNearest id={ID} />);

    fireEvent.click(screen.getByRole('button', { name: 'Load' }));

    expect(await screen.findByText('The semantic cache has no question')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined();
  });
});
