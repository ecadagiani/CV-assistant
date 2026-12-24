import { describe, expect, it, vi } from 'vitest';

import {
  deleteVectorDocuments,
  findNearestDocuments,
  listVectorDocumentIds,
  readVectorDocument,
  saveVectorDocument,
} from './vectorDocuments.ts';

const client = vi.hoisted(() => ({
  del: vi.fn(),
  ft: { search: vi.fn() },
  json: { get: vi.fn(), set: vi.fn() },
  scanIterator: vi.fn(),
}));

vi.mock('./client.ts', () => ({ getRedisClient: () => Promise.resolve(client) }));

describe('saveVectorDocument', () => {
  it('should write the document under a key that the index of its store covers', async () => {
    await saveVectorDocument({ keyPrefix: 'emb:a:knowledges' }, '42', {
      knowledgeText: 'Robin hikes.',
      knowledgeVector: [1, 0],
    });

    expect(client.json.set).toHaveBeenCalledExactlyOnceWith('emb:a:knowledges:42', '$', {
      knowledgeText: 'Robin hikes.',
      knowledgeVector: [1, 0],
    });
  });
});

describe('readVectorDocument', () => {
  it('should give the document of the store when it has one for the id', async () => {
    client.json.get.mockResolvedValue({ knowledgeText: 'Robin hikes.' });

    const document = await readVectorDocument({ keyPrefix: 'emb:a:knowledges' }, '42');

    expect(document).toStrictEqual({ knowledgeText: 'Robin hikes.' });
    expect(client.json.get).toHaveBeenCalledExactlyOnceWith('emb:a:knowledges:42');
  });
});

describe('deleteVectorDocuments', () => {
  it('should look for the documents of every embedding model', async () => {
    client.scanIterator.mockReturnValue([]);

    await deleteVectorDocuments('knowledges', '42');

    expect(client.scanIterator).toHaveBeenCalledWith({ MATCH: 'emb:*:knowledges:42' });
  });

  it('should delete the documents of every page when Redis gives several', async () => {
    client.scanIterator.mockReturnValue([['emb:a:knowledges:42', 'emb:b:knowledges:42'], [], ['emb:c:knowledges:42']]);

    await deleteVectorDocuments('knowledges', '42');

    expect(client.del).toHaveBeenCalledExactlyOnceWith([
      'emb:a:knowledges:42',
      'emb:b:knowledges:42',
      'emb:c:knowledges:42',
    ]);
  });

  it('should ask Redis to delete nothing when there is no document', async () => {
    client.scanIterator.mockReturnValue([[]]);

    await deleteVectorDocuments('knowledges', '42');

    expect(client.del).not.toHaveBeenCalled();
  });
});

describe('listVectorDocumentIds', () => {
  it('should look for the documents of every embedding model', async () => {
    client.scanIterator.mockReturnValue([]);

    await listVectorDocumentIds('knowledges');

    expect(client.scanIterator).toHaveBeenCalledWith({ MATCH: 'emb:*:knowledges:*' });
  });

  it('should list an id once when several models have its document', async () => {
    client.scanIterator.mockReturnValue([
      ['emb:a:knowledges:65a000000000000000000001', 'emb:b:knowledges:65a000000000000000000002'],
      ['emb:b:knowledges:65a000000000000000000001'],
    ]);

    const ids = await listVectorDocumentIds('knowledges');

    expect(ids).toStrictEqual(['65a000000000000000000001', '65a000000000000000000002']);
  });

  it.each(['emb:a:knowledges:42', 'emb:a:knowledges:', 'emb:a:knowledges:65a000000000000000000001:x'])(
    'should ignore the key %s when it does not end with an id of MongoDB',
    async (key) => {
      client.scanIterator.mockReturnValue([[key]]);

      const ids = await listVectorDocumentIds('knowledges');

      expect(ids).toStrictEqual([]);
    },
  );
});

describe('findNearestDocuments', () => {
  it('should ask for the closest documents, with the embedding as 32-bit floats', async () => {
    client.ft.search.mockResolvedValue({ documents: [] });

    await findNearestDocuments([1, -0.5], {
      indexKey: 'idx:knowledges',
      resultCount: 3,
      returnFields: ['knowledgeText'],
      vectorField: 'knowledgeVector',
    });

    expect(client.ft.search).toHaveBeenCalledWith('idx:knowledges', '*=>[KNN 3 @knowledgeVector $embedding AS score]', {
      DIALECT: 2,
      LIMIT: { from: 0, size: 3 },
      PARAMS: { embedding: Buffer.from([0x00, 0x00, 0x80, 0x3f, 0x00, 0x00, 0x00, 0xbf]) },
      RETURN: ['score', 'knowledgeText'],
      SORTBY: { BY: 'score' },
    });
  });

  it('should give each document with its distance as a number', async () => {
    client.ft.search.mockResolvedValue({ documents: [{ id: 'emb:1', value: { knowledgeText: 'a', score: '0.1' } }] });

    const documents = await findNearestDocuments([1], {
      indexKey: 'idx:knowledges',
      resultCount: 1,
      returnFields: ['knowledgeText'],
      vectorField: 'knowledgeVector',
    });

    expect(documents).toStrictEqual([{ distance: 0.1, knowledgeText: 'a' }]);
  });
});
