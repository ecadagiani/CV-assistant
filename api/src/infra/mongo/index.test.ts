/**
 * The MongoDB connection (src/infra/mongo/index.js) with mongoose spied on: it waits for 'open'.
 * test/integration/*.test.ts connect for real to an in-memory MongoDB.
 */
import mongoose from 'mongoose';
import cachegoose from 'recachegoose';
import { describe, expect, it, vi } from 'vitest';

import { DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_USERNAME } from '../../config/index.js';
import connectToMongo from './index.js';

vi.mock('recachegoose', () => ({ default: vi.fn() }));

describe('connectToMongo', () => {
  function spyConnection() {
    const handlers: Record<string, (value?: unknown) => Promise<void> | void> = {};
    const connect = vi.spyOn(mongoose, 'connect').mockResolvedValue(mongoose);
    vi.spyOn(mongoose.connection, 'on').mockImplementation((event, handler) => {
      handlers[String(event)] = handler as (value?: unknown) => void;
      return mongoose.connection;
    });
    vi.spyOn(mongoose.connection, 'once').mockImplementation((event, handler) => {
      handlers[String(event)] = handler as () => Promise<void>;
      return mongoose.connection;
    });
    return { connect, handlers };
  }

  it('connects to the URI, sets up the memory query cache and resolves once open', async () => {
    const { connect, handlers } = spyConnection();

    const connected = connectToMongo('mongodb://db.test:27017/cv');
    await handlers['open']?.();
    await connected;

    expect(cachegoose).toHaveBeenCalledWith(mongoose, { engine: 'memory' });
    expect(connect).toHaveBeenCalledWith('mongodb://db.test:27017/cv');
  });

  it('builds the URI from the DB_* variables by default', () => {
    const { connect } = spyConnection();

    void connectToMongo();

    expect(connect).toHaveBeenCalledWith(
      `mongodb://${String(DB_USERNAME)}:${String(DB_PASSWORD)}@${String(DB_HOST)}:${String(DB_PORT)}/${String(DB_NAME)}`,
    );
  });

  it('rejects on a connection error', async () => {
    const { handlers } = spyConnection();
    const error = new Error('auth failed');

    const connected = connectToMongo('mongodb://db.test:27017/cv');
    await handlers['error']?.(error);

    await expect(connected).rejects.toBe(error);
  });
});
