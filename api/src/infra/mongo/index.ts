import mongoose from 'mongoose';
import cachegoose from 'recachegoose';

import { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME } from '../../config/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';

declare module 'mongoose' {
  // recachegoose adds `cache` to queries at runtime, but its own types still augment `DocumentQuery`, which
  // Mongoose 8 no longer has. The type parameters must repeat those of Mongoose's `Query` to merge with it.
  /* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/no-empty-object-type */
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- a declaration merge needs an interface
  interface Query<
    ResultType,
    DocType,
    THelpers = {},
    RawDocType = DocType,
    QueryOp = 'find',
    TInstanceMethods = Record<string, never>,
  > {
    /** Caches the result of the query in memory for `ttl` seconds. */
    cache(ttl?: number, customKey?: string): this;
  }
  /* eslint-enable @typescript-eslint/no-unused-vars, @typescript-eslint/no-empty-object-type */
}

/**
 * Connects mongoose to the database, with the memory query cache of recachegoose.
 *
 * @param uri - MongoDB connection string, built from the DB_* environment variables by default.
 */
async function connectToMongo(
  uri = `mongodb://${DB_USERNAME ?? ''}:${DB_PASSWORD ?? ''}@${DB_HOST ?? ''}:${DB_PORT ?? ''}/${DB_NAME ?? ''}`,
): Promise<void> {
  cachegoose(mongoose, {
    engine: 'memory',
  });
  return new Promise((resolve, reject) => {
    void logInfo({ withStdOut: true }, 'Connecting to database...');
    void mongoose.connect(uri);
    mongoose.connection.on('error', (err: Error) => {
      void logError({ withStdOut: true }, 'Error on mongoose.connection', err);
      reject(err);
    });
    mongoose.connection.once('open', () => {
      void logInfo({ withStdOut: true }, 'Connected to database');
      resolve();
    });
  });
}

export default connectToMongo;
