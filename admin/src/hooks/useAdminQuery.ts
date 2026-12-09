import type { z } from 'zod';

import { useEffect, useState } from 'react';

import { AdminApiError, adminFetch } from 'src/services/api';

type Result<Data> = { data?: Data; error?: AdminApiError; path: string; reloads: number };

export type AdminQuery<Data> = {
  data?: Data;
  error?: AdminApiError;
  isLoading: boolean;
  /** Calls the API again; the data already shown stays until the new answer. */
  reload: () => void;
};

/**
 * GETs `/api/admin<path>` and parses the answer with `schema`, which must be a constant. A new path or an unmount
 * aborts the call in flight, so a late answer never replaces the one of the current path.
 */
function useAdminQuery<Data>(path: string, schema: z.ZodType<Data>): AdminQuery<Data> {
  const [reloads, setReloads] = useState(0);
  const [result, setResult] = useState<Result<Data> | undefined>();

  useEffect(() => {
    const controller = new AbortController();
    adminFetch(path, schema, { signal: controller.signal }).then(
      (data) => {
        // an answer that arrives after the abort, once fetch had already resolved, is dropped too
        if (!controller.signal.aborted) setResult({ data, path, reloads });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setResult({
          error: error instanceof AdminApiError ? error : new AdminApiError(0, { error: String(error) }),
          path,
          reloads,
        });
      },
    );
    return () => {
      controller.abort();
    };
  }, [path, schema, reloads]);

  // the result of another path is never shown; the one of a previous reload stays until the new one
  const current = result?.path === path ? result : undefined;
  return {
    ...(current?.data !== undefined && { data: current.data }),
    ...(current?.error && { error: current.error }),
    isLoading: current?.reloads !== reloads,
    reload: () => {
      setReloads((count) => count + 1);
    },
  };
}

export default useAdminQuery;
