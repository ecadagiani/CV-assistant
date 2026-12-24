/** The nightly clean (src/controllers/dbController/cleanDb) of a database that is larger than MAX_DB_SIZE_GB, 10 GB. */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { getDataSizeGB } from '../../src/controllers/dbController/cleanDb/dataSize.ts';
import { cleanDb } from '../../src/controllers/dbController/cleanDb/index.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { useTestDatabase } from './helpers/database.ts';

vi.mock(import('../../src/controllers/dbController/cleanDb/dataSize.ts'));

useTestDatabase();

beforeAll(() => {
  vi.useFakeTimers({ now: new Date('2026-03-16T12:00:00.000Z'), toFake: ['Date'] });
});

beforeEach(async () => {
  await LlmLimiterModel.collection.deleteMany();
  await MessageModel.collection.deleteMany();
});

describe('cleanDb', () => {
  it('should keep what is less than a year old when the database is small enough', async () => {
    vi.mocked(getDataSizeGB).mockResolvedValue(9);
    await MessageModel.collection.insertMany([
      { updatedAt: new Date('2025-03-12T12:00:00.000Z') },
      { updatedAt: new Date('2025-03-19T12:00:00.000Z') },
    ]);

    const result = await cleanDb();

    expect(result).toMatchObject({ dataSizeGB: 9, deletedMessages: 1 });
  });

  it('should delete one more week at a time while the database is too large', async () => {
    vi.mocked(getDataSizeGB).mockResolvedValueOnce(12).mockResolvedValueOnce(11).mockResolvedValueOnce(9);
    await MessageModel.collection.insertMany([
      { updatedAt: new Date('2025-03-12T12:00:00.000Z') },
      { updatedAt: new Date('2025-03-19T12:00:00.000Z') },
      { updatedAt: new Date('2025-03-26T12:00:00.000Z') },
      { updatedAt: new Date('2025-04-02T12:00:00.000Z') },
    ]);
    await LlmLimiterModel.collection.insertMany([
      { updatedAt: new Date('2025-03-19T12:00:00.000Z') },
      { updatedAt: new Date('2025-04-02T12:00:00.000Z') },
    ]);

    const result = await cleanDb();

    expect(result).toMatchObject({ dataSizeGB: 9, deletedLlmLimiter: 1, deletedMessages: 3 });
    expect(await MessageModel.distinct('updatedAt')).toStrictEqual([new Date('2025-04-02T12:00:00.000Z')]);
  });

  it('should keep the last week when the database stays too large', async () => {
    vi.mocked(getDataSizeGB).mockResolvedValue(12);
    await MessageModel.collection.insertMany([
      { updatedAt: new Date('2026-03-01T12:00:00.000Z') },
      { updatedAt: new Date('2026-03-10T12:00:00.000Z') },
    ]);

    const result = await cleanDb();

    expect(result).toMatchObject({ dataSizeGB: 12, deletedMessages: 1 });
  });
});
