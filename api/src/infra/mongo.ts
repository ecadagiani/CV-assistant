import mongoose from 'mongoose';

import { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME } from '../config.ts';

const DEFAULT_URI = `mongodb://${DB_USERNAME ?? ''}:${DB_PASSWORD ?? ''}@${DB_HOST ?? ''}:${DB_PORT ?? ''}/${DB_NAME ?? ''}`;

/** Connects Mongoose to the database of the environment, unless the caller names another. */
export async function connectToMongo(uri = DEFAULT_URI): Promise<void> {
  await mongoose.connect(uri);
}
