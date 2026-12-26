import mongoose from 'mongoose';

/** The size of the data of the database, in GB. */
export async function getDataSizeGB(): Promise<number> {
  const { db } = mongoose.connection;
  if (!db) throw new Error('Mongoose is not connected to the database');
  const { dataSize } = await db.stats();
  return Number(dataSize) / 1024 ** 3;
}
