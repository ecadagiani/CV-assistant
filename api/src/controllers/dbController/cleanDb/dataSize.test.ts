import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';

import { getDataSizeGB } from './dataSize.ts';

describe('getDataSizeGB', () => {
  it('should convert the bytes that MongoDB counts to GB', async () => {
    // the connection has no `db` before it opens
    Object.assign(mongoose.connection, { db: { stats: () => Promise.resolve({ dataSize: 2_147_483_648 }) } });

    const size = await getDataSizeGB();

    expect(size).toBe(2);
  });
});
