import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, beforeAll } from 'vitest';

import connectToMongo from '../../src/db/index.js';
import initI18n from '../../src/i18n/index.js';

/**
 * Starts an in-memory MongoDB for the test file, initialized as at server startup: indexes,
 * default settings and the knowledge base of the fixtures (src/db/index.js). Also loads i18n.
 * Call it at the top level of an integration test file.
 */
export function useTestDatabase(): void {
  let mongoServer: MongoMemoryServer | undefined;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await initI18n();
    await connectToMongo(mongoServer.getUri());
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer?.stop();
  });
}
