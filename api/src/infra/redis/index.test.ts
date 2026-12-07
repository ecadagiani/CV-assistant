/** The Redis client (node-redis mocked): one shared connection, the vector indexes and the KNN query. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as RedisClientModule from './index.js';

import { TEST_SETTINGS } from '../../../test/helpers/fakeSettings.ts';

type RedisModule = typeof RedisClientModule;

const { createClient, fakeClient } = vi.hoisted(() => {
  const client = {
    connect: vi.fn(),
    ft: { create: vi.fn(), dropIndex: vi.fn(), search: vi.fn() },
    on: vi.fn(),
  };
  return { createClient: vi.fn(() => client), fakeClient: client };
});

vi.mock('redis', async (importOriginal) => ({ ...(await importOriginal<object>()), createClient }));

const EMBEDDING_SIZE = TEST_SETTINGS['OPENAI_EMBEDDING_SIZE'] as number;

interface ClientOptions {
  socket: { reconnectStrategy: (retries: number) => Error | number };
  url: string;
}

// the client is a module-level singleton: each test starts from a fresh module
let redis: RedisModule;
beforeEach(async () => {
  vi.resetModules();
  redis = await import('./index.js');
});

describe('getRedisClient', () => {
  it('connects once and shares the client', async () => {
    const first: unknown = await redis.default();
    const second: unknown = await redis.default();

    expect(first).toBe(fakeClient);
    expect(second).toBe(fakeClient);
    expect(createClient).toHaveBeenCalledOnce();
    expect(fakeClient.connect).toHaveBeenCalledOnce();
    expect(fakeClient.on).toHaveBeenCalledWith('error', expect.any(Function));
  });

  it('retries every 500 ms more, and gives up after 20 attempts', async () => {
    await redis.default();
    const [options] = createClient.mock.calls[0] as unknown as [ClientOptions];

    expect(options.url).toMatch(/^redis:\/\//);
    expect(options.socket.reconnectStrategy(1)).toBe(500);
    expect(options.socket.reconnectStrategy(20)).toBe(10_000);
    expect(options.socket.reconnectStrategy(21)).toStrictEqual(new Error('Too many retries.'));
  });
});

describe('initRedis', () => {
  it('recreates the two vector indexes, sized by OPENAI_EMBEDDING_SIZE, with the L2 distance', async () => {
    await redis.initRedis({ embeddingSize: EMBEDDING_SIZE });

    expect(fakeClient.ft.dropIndex.mock.calls).toStrictEqual([['idx:knowledges'], ['idx:semanticCache']]);
    expect(fakeClient.ft.create).toHaveBeenCalledWith(
      'idx:knowledges',
      expect.objectContaining({
        '$.knowledgeVector': expect.objectContaining({ DIM: EMBEDDING_SIZE, DISTANCE_METRIC: 'L2' }) as unknown,
      }),
      { ON: 'JSON', PREFIX: 'knowledges:' },
    );
    expect(fakeClient.ft.create).toHaveBeenCalledWith(
      'idx:semanticCache',
      expect.objectContaining({
        '$.semanticCacheVector': expect.objectContaining({ DIM: EMBEDDING_SIZE, DISTANCE_METRIC: 'L2' }) as unknown,
      }),
      { ON: 'JSON', PREFIX: 'semanticCache:' },
    );
  });

  it('skips the drop of the semantic cache index when the knowledge index is missing', async () => {
    // characterization: both drops share one try, so on a first start the semantic cache index,
    // if it exists, is not dropped and its create then fails
    fakeClient.ft.dropIndex.mockRejectedValueOnce(new Error('Unknown Index name'));

    await redis.initRedis({ embeddingSize: EMBEDDING_SIZE });

    expect(fakeClient.ft.dropIndex).toHaveBeenCalledOnce();
    expect(fakeClient.ft.create).toHaveBeenCalledTimes(2);
  });
});

describe('querySimilarVectorByKNN', () => {
  const options = { indexKey: 'idx:knowledges', returnFields: ['knowledgeText'], vectorField: 'knowledgeVector' };

  it('asks the k nearest documents, sorted by score, and returns their values', async () => {
    fakeClient.ft.search.mockResolvedValueOnce({
      documents: [{ id: 'knowledges:1', value: { knowledgeText: 'a', score: '0.1' } }],
      total: 1,
    });

    expect(await redis.querySimilarVectorByKNN([0.5, 1], { ...options, resultCount: 3 })).toStrictEqual([
      { knowledgeText: 'a', score: '0.1' },
    ]);
    expect(fakeClient.ft.search).toHaveBeenCalledWith(
      'idx:knowledges',
      '*=>[KNN 3 @knowledgeVector $searchBlob AS score]',
      {
        DIALECT: 2,
        LIMIT: { from: 0, size: 3 },
        PARAMS: { searchBlob: Buffer.from(new Float32Array([0.5, 1]).buffer) },
        RETURN: ['score', 'knowledgeText'],
        SORTBY: { BY: 'score' },
      },
    );
  });

  it('asks 5 documents by default', async () => {
    fakeClient.ft.search.mockResolvedValueOnce({ documents: [], total: 0 });

    await redis.querySimilarVectorByKNN([1], options);

    expect(fakeClient.ft.search).toHaveBeenCalledWith(
      'idx:knowledges',
      '*=>[KNN 5 @knowledgeVector $searchBlob AS score]',
      expect.objectContaining({ LIMIT: { from: 0, size: 5 } }),
    );
  });

  it('throws without an embedding', async () => {
    await expect(redis.querySimilarVectorByKNN(undefined as unknown as number[], options)).rejects.toThrow(
      'embedding must be provided',
    );
    expect(fakeClient.ft.search).not.toHaveBeenCalled();
  });
});
