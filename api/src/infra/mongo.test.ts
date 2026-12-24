/** test/integration connects for real, to a MongoDB in memory. */
import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { connectToMongo } from './mongo.ts';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('connectToMongo', () => {
  it('should connect to the database of the environment when the caller names none', async () => {
    vi.stubEnv('DB_HOST', 'db.test');
    vi.stubEnv('DB_NAME', 'cv');
    vi.stubEnv('DB_PASSWORD', 'secret');
    vi.stubEnv('DB_PORT', '27017');
    vi.stubEnv('DB_USERNAME', 'robin');
    vi.resetModules();
    const connect = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    const mongo = await import('./mongo.ts');

    await mongo.connectToMongo();

    expect(connect).toHaveBeenCalledWith('mongodb://robin:secret@db.test:27017/cv');
  });

  it('should reject when the connection fails', async () => {
    vi.spyOn(mongoose, 'connect').mockRejectedValue(new Error('auth failed'));

    await expect(connectToMongo('mongodb://db.test:27017/cv')).rejects.toThrow('auth failed');
  });
});
