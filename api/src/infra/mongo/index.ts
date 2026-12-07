import mongoose from 'mongoose';
import cachegoose from 'recachegoose';

import { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME } from '../../config/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';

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
