import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll } from 'vitest';

import { startServices } from '../../../src/startup/index.ts';

/**
 * Starts an in-memory MongoDB for the test file, initialized as at server startup: indexes,
 * default settings and the knowledge base of the fixtures, through startServices (src/startup/index.ts),
 * with i18n; the Redis indexes are faked by test/integration/setup.ts.
 * Call it at the top level of an integration test file.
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
