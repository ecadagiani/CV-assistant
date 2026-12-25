/** The documents that the admin selects in a list and deletes at once. */
import type { AdminBulkDeleteResponse } from '@cv-assistant/contract/admin.ts';

import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { storedVector } from './helpers/fakeVectorStore.ts';

useTestDatabase();
const admin = useAdminApi();

const UNKNOWN_ID = String(new Types.ObjectId());

describe('POST /api/admin/:collection/bulk-delete', () => {
  it('should delete each document with what depends on it, and count those that existed', async () => {
    const keys = ['admin_bulk_1', 'admin_bulk_2'];
    await populateKnowledgeBase(keys.map((key) => ({ key, text: `Text of ${key}.` })));
    const entries = await KnowledgeModel.find({ key: { $in: keys } });
    const ids = entries.map(({ _id }) => String(_id));

    const response = await admin.json<AdminBulkDeleteResponse>('/knowledges/bulk-delete', {
      body: { ids: [...ids, UNKNOWN_ID] },
      method: 'POST',
    });

    expect(response).toStrictEqual({ body: { deleted: 2 }, status: 200 });
    expect(await KnowledgeModel.countDocuments({ key: { $in: keys } })).toBe(0);
    expect(ids.filter((id) => storedVector('knowledges', id))).toStrictEqual([]);
  });

  it.each([
    ['no id', { ids: [] }],
    ['an invalid id', { ids: ['123'] }],
    ['a MongoDB operator', { ids: { $ne: null } }],
    ['another key', { filter: {}, ids: [UNKNOWN_ID] }],
  ])('should answer 400, and delete nothing, when it gets %s', async (_problem, body) => {
    const count = await KnowledgeModel.countDocuments();

    const { status } = await admin.call('/knowledges/bulk-delete', { body, method: 'POST' });

    expect(status).toBe(400);
    expect(await KnowledgeModel.countDocuments()).toBe(count);
  });

  it('should answer 404 when the collection is unknown', async () => {
    const { status } = await admin.call('/unknown/bulk-delete', { body: { ids: [UNKNOWN_ID] }, method: 'POST' });

    expect(status).toBe(404);
  });
});
