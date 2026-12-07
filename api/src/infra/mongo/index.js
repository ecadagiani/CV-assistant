import mongoose from 'mongoose';
import cachegoose from 'recachegoose';

import { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME } from '../../config/index.js';
import { logError, logInfo } from '../../utils/logger/index.js';

/**
 * Connects mongoose to the database, with the memory query cache of recachegoose.
 *
 * @param {string} [uri] - MongoDB connection string, built from the DB_* environment variables by default.
 * @returns {Promise<void>}
 */
async function connectToMongo(uri = `mongodb://${DB_USERNAME}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}`) {
  cachegoose(mongoose, {
    engine: 'memory',
  });
  return new Promise((resolve, reject) => {
    logInfo({ withStdOut: true }, 'Connecting to database...');
    mongoose.connect(uri);
    mongoose.connection.on('error', (err) => {
      logError({ withStdOut: true }, 'Error on mongoose.connection', err);
      reject(err);
    });
    mongoose.connection.once('open', () => {
      logInfo({ withStdOut: true }, 'Connected to database');
      resolve();
    });
  });
}

export default connectToMongo;
