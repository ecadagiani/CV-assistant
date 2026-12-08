import mongoose from 'mongoose';

/** The size of the data of the database, in gigabytes. */
export async function getDataSizeGB(): Promise<number> {
  const { db } = mongoose.connection;
  if (!db) throw new Error('Mongoose is not connected to the database');
  const stats = await db.stats();
  return Number(stats['dataSize']) / (1024 * 1024 * 1024);
}
