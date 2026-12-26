/** A MongoDB in memory for each test file. */
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll } from 'vitest';

import { startServices } from '../../../src/startup/index.ts';

/**
 * Starts the services of the API on an empty database: they add the indexes, the default settings and the knowledge base
 * of the fixtures. To call at the top level of a test file.
 */
export function useTestDatabase(): void {
  let mongoServer: MongoMemoryServer | undefined;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await startServices({ mongoUri: mongoServer.getUri() });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer?.stop();
  });
}
