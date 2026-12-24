import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { AdminApiError, adminFetch } from 'src/services/api';

import { useAdminQuery } from './useAdminQuery';

vi.mock('src/services/api', { spy: true });

const banSchema = z.strictObject({ value: z.string() });

describe('useAdminQuery', () => {
  it('should be loading until the API answers', () => {
    vi.mocked(adminFetch).mockReturnValue(new Promise(() => undefined));

    const { result } = renderHook(() => useAdminQuery('/bans/1', banSchema));

    expect(result.current).toMatchObject({ data: undefined, error: undefined, isLoading: true });
  });

  it('should give the answer of the API', async () => {
    vi.mocked(adminFetch).mockResolvedValue({ value: '10.0.0.1' });

    const { result } = renderHook(() => useAdminQuery('/bans/1', banSchema));

    await waitFor(() => {
      expect(result.current).toMatchObject({ data: { value: '10.0.0.1' }, error: undefined, isLoading: false });
    });
  });

  it('should give the error when the call fails', async () => {
    vi.mocked(adminFetch).mockRejectedValue(new AdminApiError(404, 'Not found'));

    const { result } = renderHook(() => useAdminQuery('/bans/1', banSchema));

    await waitFor(() => {
      expect(result.current).toMatchObject({ data: undefined, error: { status: 404 }, isLoading: false });
    });
  });

  it('should keep the data while it loads them again', async () => {
    const answer = Promise.resolve({ value: '10.0.0.1' });
    vi.mocked(adminFetch)
      .mockReturnValueOnce(answer)
      .mockReturnValueOnce(new Promise(() => undefined));
    const { result } = renderHook(() => useAdminQuery('/bans/1', banSchema));
    await act(() => answer);

    act(() => {
      result.current.reload();
    });

    expect(result.current).toMatchObject({ data: { value: '10.0.0.1' }, isLoading: true });
  });

  it('should not give the data of the former path while the new one loads', async () => {
    const answer = Promise.resolve({ value: '10.0.0.1' });
    vi.mocked(adminFetch)
      .mockReturnValueOnce(answer)
      .mockReturnValueOnce(new Promise(() => undefined));
    const { rerender, result } = renderHook(({ path }) => useAdminQuery(path, banSchema), {
      initialProps: { path: '/bans/1' },
    });
    await act(() => answer);

    rerender({ path: '/bans/2' });

    expect(result.current).toMatchObject({ data: undefined, isLoading: true });
  });

  it('should ignore the answer of a former path when it comes last', async () => {
    const first = Promise.withResolvers<unknown>();
    const second = Promise.withResolvers<unknown>();
    vi.mocked(adminFetch).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { rerender, result } = renderHook(({ path }) => useAdminQuery(path, banSchema), {
      initialProps: { path: '/bans/1' },
    });
    rerender({ path: '/bans/2' });

    await act(async () => {
      second.resolve({ value: '10.0.0.2' });
      await second.promise;
      first.resolve({ value: '10.0.0.1' });
    });

    expect(result.current.data).toStrictEqual({ value: '10.0.0.2' });
  });

  it('should abort the call when the screen closes', () => {
    vi.mocked(adminFetch).mockReturnValue(new Promise(() => undefined));
    const { unmount } = renderHook(() => useAdminQuery('/bans/1', banSchema));

    unmount();

    expect(vi.mocked(adminFetch).mock.lastCall?.[2]?.signal?.aborted).toBe(true);
  });
});
