import type { z } from 'zod';

import { useEffect, useState } from 'react';

import type { AdminApiError } from 'src/services/api';

import { adminFetch } from 'src/services/api';

type Result<Data> = { data?: Data; error?: AdminApiError; path: string; reloads: number };

export type AdminQuery<Data> = {
  data: Data | undefined;
  error: AdminApiError | undefined;
  isLoading: boolean;
  /** Calls the API again. The former answer stays until the new one. */
  reload: () => void;
};

/** Reads `/api/admin<path>`. Declare `schema` outside the component: a new one calls the API again. */
export function useAdminQuery<Data>(path: string, schema: z.ZodType<Data>): AdminQuery<Data> {
  const [reloads, setReloads] = useState(0);
  const [result, setResult] = useState<Result<Data>>();

  useEffect(
    function loadPath() {
      const controller = new AbortController();
      const { signal } = controller;
      adminFetch(path, schema, { signal }).then(
        (data) => {
          if (!signal.aborted) setResult({ data, path, reloads });
        },
        (error: unknown) => {
          // adminFetch rejects with nothing else
          if (!signal.aborted) setResult({ error: error as AdminApiError, path, reloads });
        },
      );
      return () => {
        controller.abort();
      };
    },
    [path, schema, reloads],
  );

  // the answer of another path is never shown
  const current = result?.path === path ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    isLoading: current?.reloads !== reloads,
    reload: () => {
      setReloads((count) => count + 1);
    },
  };
}
