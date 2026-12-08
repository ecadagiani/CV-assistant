import mongoose from 'mongoose';

/** The size of the data of the database, in gigabytes. */
export async function getDataSizeGB(): Promise<number> {
  const stats = await mongoose.connection.db.stats();
  return Number(stats['dataSize']) / (1024 * 1024 * 1024);
}
