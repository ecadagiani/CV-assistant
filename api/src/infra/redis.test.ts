/** The Redis client (node-redis mocked): one shared connection, the vector indexes and the KNN query. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type * as RedisClientModule from './redis.ts';

import { logError } from '../utils/logger.ts';

type RedisModule = typeof RedisClientModule;

const { createClient, fakeClient } = vi.hoisted(() => {
  const client = {
    connect: vi.fn(),
    del: vi.fn(),
    ft: {
      // eslint-disable-next-line @typescript-eslint/naming-convention -- the node-redis name of FT._LIST
      _list: vi.fn((): Promise<string[]> => Promise.resolve([])),
      create: vi.fn(),
      dropIndex: vi.fn(),
      search: vi.fn(),
    },
    on: vi.fn(),
    scanIterator: vi.fn(),
  };
  return { createClient: vi.fn(() => client), fakeClient: client };
});

vi.mock('redis', async (importOriginal) => ({ ...(await importOriginal<object>()), createClient }));

const MODEL = 'openai:text-embedding-3-small';
const EMBEDDING_SIZE = 1536;
const STORE = `${MODEL}:${String(EMBEDDING_SIZE)}`;

type ClientOptions = {
  RESP: number;
  socket: { reconnectStrategy: (retries: number) => number };
  url: string;
};

// the client is a module-level singleton: each test starts from a fresh module
let redis: RedisModule;
beforeEach(async () => {
  vi.resetModules();
  redis = await import('./redis.ts');
});

describe('getRedisClient', () => {
  it('connects once and shares the client', async () => {
    const first: unknown = await redis.getRedisClient();
    const second: unknown = await redis.getRedisClient();

    expect(first).toBe(fakeClient);
    expect(second).toBe(fakeClient);
    expect(createClient).toHaveBeenCalledOnce();
    expect(fakeClient.connect).toHaveBeenCalledOnce();
    expect(fakeClient.on).toHaveBeenCalledWith('error', expect.any(Function));
  });

  it('speaks RESP2, whose FT.SEARCH, FT._LIST and JSON.GET replies the callers read', async () => {
    await redis.getRedisClient();
    const [options] = createClient.mock.calls[0] as unknown as [ClientOptions];

    expect(options.RESP).toBe(2);
  });

  it('retries every 500 ms more, up to 10 s, and never gives up', async () => {
    await redis.getRedisClient();
    const [options] = createClient.mock.calls[0] as unknown as [ClientOptions];
    const { reconnectStrategy } = options.socket;

    expect(options.url).toMatch(/^redis:\/\//);
    // 0 is the first attempt, right after the connection is lost
    expect([0, 1, 2, 19, 20, 21, 10_000].map((retries) => reconnectStrategy(retries))).toStrictEqual([
      0, 500, 1000, 9500, 10_000, 10_000, 10_000,
    ]);
  });

  it('logs an outage that lasts once, when the delay reaches its maximum', async () => {
    await redis.getRedisClient();
    const [options] = createClient.mock.calls[0] as unknown as [ClientOptions];

    for (let retries = 0; retries < 20; retries += 1) options.socket.reconnectStrategy(retries);
    expect(logError).not.toHaveBeenCalled();

    for (let retries = 20; retries < 100; retries += 1) options.socket.reconnectStrategy(retries);
    expect(logError).toHaveBeenCalledExactlyOnceWith(
      { withStdOut: true },
      expect.stringContaining('Redis still unreachable after 20 attempts'),
    );
  });
});

describe('ensureVectorIndexes', () => {
  it('creates the two vector indexes of the model, sized by its embedding size, with the L2 distance', async () => {
    expect(await redis.ensureVectorIndexes({ embeddingModel: MODEL, embeddingSize: EMBEDDING_SIZE })).toStrictEqual({
      created: true,
    });

    expect(fakeClient.ft.create).toHaveBeenCalledWith(
      `idx:${STORE}:knowledges`,
      expect.objectContaining({
        '$.knowledgeVector': expect.objectContaining({ DIM: EMBEDDING_SIZE, DISTANCE_METRIC: 'L2' }) as unknown,
      }),
      { ON: 'JSON', PREFIX: `emb:${STORE}:knowledges:` },
    );
    expect(fakeClient.ft.create).toHaveBeenCalledWith(
      `idx:${STORE}:semanticCache`,
      expect.objectContaining({
        '$.semanticCacheVector': expect.objectContaining({ DIM: EMBEDDING_SIZE, DISTANCE_METRIC: 'L2' }) as unknown,
      }),
      { ON: 'JSON', PREFIX: `emb:${STORE}:semanticCache:` },
    );
  });

  it('creates only the missing index, and keeps the existing ones', async () => {
    fakeClient.ft._list.mockResolvedValueOnce([`idx:${STORE}:knowledges`, 'idx:other:semanticCache']);

    expect(await redis.ensureVectorIndexes({ embeddingModel: MODEL, embeddingSize: EMBEDDING_SIZE })).toStrictEqual({
      created: true,
    });

    expect(fakeClient.ft.create).toHaveBeenCalledExactlyOnceWith(
      `idx:${STORE}:semanticCache`,
      expect.anything(),
      expect.anything(),
    );
    expect(fakeClient.ft.dropIndex).not.toHaveBeenCalled();
  });

  it('creates other indexes for another size of the same model', async () => {
    fakeClient.ft._list.mockResolvedValueOnce([`idx:${MODEL}:3072:knowledges`, `idx:${MODEL}:3072:semanticCache`]);

    await redis.ensureVectorIndexes({ embeddingModel: MODEL, embeddingSize: EMBEDDING_SIZE });

    expect(fakeClient.ft.create).toHaveBeenCalledTimes(2);
  });

  it('creates nothing when both indexes exist', async () => {
    fakeClient.ft._list.mockResolvedValueOnce([`idx:${STORE}:knowledges`, `idx:${STORE}:semanticCache`]);

    expect(await redis.ensureVectorIndexes({ embeddingModel: MODEL, embeddingSize: EMBEDDING_SIZE })).toStrictEqual({
      created: false,
    });
    expect(fakeClient.ft.create).not.toHaveBeenCalled();
  });
});

describe('initRedis', () => {
  it('drops the legacy single-model indexes with their documents, then creates the indexes of the model', async () => {
    fakeClient.ft._list.mockResolvedValue(['idx:knowledges', 'idx:semanticCache']);

    expect(await redis.initRedis({ embeddingModel: MODEL, embeddingSize: EMBEDDING_SIZE })).toStrictEqual({
      created: true,
    });

    expect(fakeClient.ft.dropIndex.mock.calls).toStrictEqual([
      ['idx:knowledges', { DD: true }],
      ['idx:semanticCache', { DD: true }],
    ]);
    expect(fakeClient.ft.create).toHaveBeenCalledTimes(2);
  });

  it('drops nothing on a database without the legacy indexes', async () => {
    await redis.initRedis({ embeddingModel: MODEL, embeddingSize: EMBEDDING_SIZE });

    expect(fakeClient.ft.dropIndex).not.toHaveBeenCalled();
  });
});

describe('deleteVectorDocuments', () => {
  it('deletes the document of every embedding model, one SCAN reply at a time', async () => {
    // each iteration yields the keys of one SCAN reply, which can be empty
    fakeClient.scanIterator.mockImplementationOnce(async function* scan() {
      await Promise.resolve();
      yield ['emb:openai:a:knowledges:42', 'emb:openrouter:b/c:knowledges:42'];
      yield [];
      yield ['emb:openai:d:knowledges:42'];
    });

    await redis.deleteVectorDocuments('knowledges', '42');

    expect(fakeClient.scanIterator).toHaveBeenCalledWith({ MATCH: 'emb:*:knowledges:42' });
    expect(fakeClient.del.mock.calls).toStrictEqual([
      [['emb:openai:a:knowledges:42', 'emb:openrouter:b/c:knowledges:42']],
      [['emb:openai:d:knowledges:42']],
    ]);
  });
});

describe('listVectorDocumentIds', () => {
  it('lists each id once, without the keys that do not end with the collection and an id', async () => {
    const id = '65a000000000000000000001';
    fakeClient.scanIterator.mockImplementationOnce(async function* scan() {
      await Promise.resolve();
      yield [`emb:openai:a:knowledges:${id}`, `emb:openrouter:b/c:free:knowledges:${id}`, 'emb:openai:a:knowledges:42'];
      yield [];
      yield [`emb:openai:a:knowledges:x:${id}`, `emb:openai:a:knowledges:${id}:x`, 'emb:a:knowledges:', `emb:a:${id}`];
      yield [`emb:openai:a:knowledges:${id.replace('a', 'A')}`, 'emb:openai:a:knowledges:65a000000000000000000002'];
    });

    expect(await redis.listVectorDocumentIds('knowledges')).toStrictEqual([id, '65a000000000000000000002']);
    expect(fakeClient.scanIterator).toHaveBeenCalledWith({ MATCH: 'emb:*:knowledges:*' });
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
