import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import useAdminQuery from './useAdminQuery.ts';

const schema = z.strictObject({ name: z.string() });

/** A fetch whose answers the test sends by hand, in any order. */
function manualFetch() {
  const pending = new Map<string, { resolve: (response: Response) => void; signal: AbortSignal | undefined }>();
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (url: string, init: RequestInit = {}) =>
        new Promise<Response>((resolve) => {
          pending.set(url, { resolve, signal: init.signal ?? undefined });
        }),
    ),
  );
  return {
    pending,
    send: (url: string, body: unknown) => {
      pending.get(url)?.resolve(new Response(JSON.stringify(body), { status: 200 }));
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useAdminQuery', () => {
  it('ignores the late answer of a previous path', async () => {
    const { pending, send } = manualFetch();
    const { rerender, result } = renderHook(({ path }) => useAdminQuery(path, schema), {
      initialProps: { path: '/first' },
    });
    rerender({ path: '/second' });

    expect(pending.get('/api/admin/first')?.signal?.aborted).toBe(true);

    await act(async () => {
      send('/api/admin/second', { name: 'second' });
      send('/api/admin/first', { name: 'first' });
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(result.current.data).toStrictEqual({ name: 'second' });
    });
    expect(result.current.isLoading).toBe(false);
  });

  it('keeps the data while it reloads, and aborts the call on unmount', async () => {
    const { pending, send } = manualFetch();
    const { result, unmount } = renderHook(() => useAdminQuery('/item', schema));
    expect(result.current.isLoading).toBe(true);

    await act(async () => {
      send('/api/admin/item', { name: 'v1' });
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(result.current.data).toStrictEqual({ name: 'v1' });
    });

    act(() => {
      result.current.reload();
    });

    expect(result.current).toMatchObject({ data: { name: 'v1' }, isLoading: true });

    unmount();

    expect(pending.get('/api/admin/item')?.signal?.aborted).toBe(true);
  });

  it('gives the error of a failed call', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify({ error: 'Not found' }), { status: 404 }))),
    );
    const { result } = renderHook(() => useAdminQuery('/bans/x', schema));

    await waitFor(() => {
      expect(result.current.error?.status).toBe(404);
    });
    expect(result.current.isLoading).toBe(false);
  });
});
