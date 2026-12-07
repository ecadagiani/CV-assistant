/** getDataSizeGB reads the data size of MongoDB, which cleanDb compares with MAX_DB_SIZE_GB. */
import mongoose from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { getDataSizeGB } from './dbSize.js';

describe('getDataSizeGB', () => {
  it('converts the dataSize of the database stats to GiB', async () => {
    // connection.db is a plain field, set on connect; typed read-only
    const connection = mongoose.connection as unknown as { db: unknown };
    const original = connection.db;
    const stats = vi.fn(() => Promise.resolve({ dataSize: 1.5 * 1024 ** 3 }));
    connection.db = { stats };
    try {
      expect(await getDataSizeGB()).toBe(1.5);
    } finally {
      connection.db = original;
    }
  });
});
