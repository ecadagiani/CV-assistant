import { describe, expect, it, vi } from 'vitest';

import { runInBackground } from './background.ts';
import { logError, logInfo } from './logger.ts';

describe('runInBackground', () => {
  it('should log the result when the task succeeds', async () => {
    runInBackground('Reindexing', () => Promise.resolve({ tokens: 12 }));

    await vi.waitFor(() => {
      expect(logInfo).toHaveBeenCalledWith({ withStdOut: true }, 'Reindexing: done', { tokens: 12 });
    });
  });

  // not caught, the rejection would exit the API
  it('should log the error when the task fails', async () => {
    runInBackground('Reindexing', () => Promise.reject(new Error('Redis down')));

    await vi.waitFor(() => {
      expect(logError).toHaveBeenCalledWith({ withStdOut: true }, 'Reindexing: failed', new Error('Redis down'));
    });
  });
});
