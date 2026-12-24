import type { AdminBulkDeleteResponse, AdminListResponse } from '@cv-assistant/contract/admin.ts';

/**
 * The removals of the admin (src/routes/adminRoute/resourceRouter/write.ts): one document at a time
 * through findOneAndDelete, so that the hooks of the models remove what depends on it.
 */
import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';

import { isIpBanned } from '../../src/controllers/ipController.ts';
import { updateKnowledgeEmbedding } from '../../src/controllers/llmController/knowledge.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { SettingModel } from '../../src/models/setting.ts';
import { UserModel } from '../../src/models/user.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { storedKeys } from './helpers/fakeVectorStore.ts';

useTestDatabase();
const admin = useAdminApi();

/** A knowledge in MongoDB and its vector in Redis, as the admin creates it. */
async function createKnowledge(key: string): Promise<string> {
  const knowledge = await KnowledgeModel.create({ key, text: `Text of ${key}` });
  await updateKnowledgeEmbedding(knowledge._id, key, `Text of ${key}`);
  return knowledge._id.toString();
}

const hasVector = (id: string) => storedKeys().some((key) => key.endsWith(`:knowledges:${id}`));

describe('DELETE /api/admin/:resource/:id', () => {
  it('removes a user, its conversations and their messages', async () => {
    const user = new UserModel();
    const messages = await MessageModel.create([{ responses: [] }, { responses: [] }]);
    const conversation = await ConversationModel.create({ messages: messages.map((m) => m._id), user: user._id });
    user.conversations = [conversation._id];
    await user.save();

    const response = await admin.call(`/users/${user._id.toString()}`, { method: 'DELETE' });

    expect(response.status).toBe(204);
    expect(await UserModel.exists({ _id: user._id })).toBeNull();
    expect(await ConversationModel.exists({ _id: conversation._id })).toBeNull();
    expect(await MessageModel.countDocuments({ _id: { $in: messages.map((m) => m._id) } })).toBe(0);
  });

  it('removes a conversation and its messages', async () => {
    const messages = await MessageModel.create([{ responses: [] }, { responses: [] }]);
    const conversation = await ConversationModel.create({ messages: messages.map((m) => m._id) });

    const response = await admin.call(`/conversations/${conversation._id.toString()}`, { method: 'DELETE' });

    expect(response.status).toBe(204);
    expect(await ConversationModel.exists({ _id: conversation._id })).toBeNull();
    expect(await MessageModel.countDocuments({ _id: { $in: messages.map((m) => m._id) } })).toBe(0);
  });

  it('removes a message from its conversation, keeping the order, and from the queries of a semantic cache', async () => {
    const conversation = new ConversationModel();
    const messages = await MessageModel.create(
      [0, 1, 2].map(() => ({ conversation: conversation._id, responses: [] })),
      { ordered: true },
    );
    const [first, removed, last] = messages.map((m) => m._id);
    conversation.messages = messages.map((m) => m._id);
    await conversation.save();
    const { updatedAt } = conversation;
    const cache = await SemanticCacheModel.create({
      queries: [
        { message: removed, question: 'Who are you?' },
        { message: last, question: 'Hello?' },
      ],
    });

    const response = await admin.call(`/messages/${String(removed)}`, { method: 'DELETE' });

    expect(response.status).toBe(204);
    const stored = await ConversationModel.findById(conversation._id).lean();
    expect(stored?.messages).toStrictEqual([first, last]);
    expect(stored?.updatedAt).toStrictEqual(updatedAt); // removing a reference is no activity
    const list = await admin.json<AdminListResponse<{ _id: string; messages: unknown[] }>>('/conversations');
    expect(list.body.items.find((item) => item._id === conversation._id.toString())?.messages).toHaveLength(2);
    const queries = (await SemanticCacheModel.findById(cache._id).lean())?.queries;
    expect(queries?.map((query) => [query.question, query.message])).toStrictEqual([
      ['Who are you?', undefined],
      ['Hello?', last],
    ]);
  });

  it('unsets the messages of a removed conversation in the semantic cache queries, and only them', async () => {
    const [removed, kept] = await ConversationModel.create([{}, {}], { ordered: true });
    const [removedMessage, keptMessage] = await MessageModel.create(
      [
        { conversation: removed?._id, responses: [] },
        { conversation: kept?._id, responses: [] },
      ],
      { ordered: true },
    );
    await ConversationModel.updateOne({ _id: removed?._id }, { messages: [removedMessage?._id] });
    await ConversationModel.updateOne({ _id: kept?._id }, { messages: [keptMessage?._id] });
    const cache = await SemanticCacheModel.create({
      queries: [
        { message: removedMessage?._id, question: 'Who are you?' },
        { message: keptMessage?._id, question: 'Hello?' },
      ],
    });

    const response = await admin.call(`/conversations/${String(removed?._id)}`, { method: 'DELETE' });

    expect(response.status).toBe(204);
    const queries = (await SemanticCacheModel.findById(cache._id).lean())?.queries;
    expect(queries?.map((query) => [query.question, query.message])).toStrictEqual([
      ['Who are you?', undefined],
      ['Hello?', keptMessage?._id],
    ]);
  });

  it('removes a conversation from its user', async () => {
    const user = new UserModel();
    const [kept, removed] = await ConversationModel.create([{ user: user._id }, { user: user._id }], { ordered: true });
    user.conversations = [kept?._id, removed?._id].filter((id) => id !== undefined);
    await user.save();

    await admin.call(`/conversations/${String(removed?._id)}`, { method: 'DELETE' });

    expect((await UserModel.findById(user._id).lean())?.conversations).toStrictEqual([kept?._id]);
  });

  it('keeps the LLM limiter of a removed user, with its counts: the month usage and the IP quota', async () => {
    const user = await UserModel.create({});
    const limiter = await LlmLimiterModel.create({
      ipAddress: '198.51.100.1',
      largeModelCount: 3,
      largeModelLimit: 5,
      slimModelCount: 2,
      slimModelLimit: 10,
      user: user._id,
    });

    await admin.call(`/users/${user._id.toString()}`, { method: 'DELETE' });

    expect(await UserModel.exists({ _id: user._id })).toBeNull();
    expect(await LlmLimiterModel.findById(limiter._id).lean()).toMatchObject({ largeModelCount: 3, slimModelCount: 2 });
  });

  it('removes the vector of a knowledge from Redis', async () => {
    const id = await createKnowledge('admin_removed');
    expect(hasVector(id)).toBe(true);

    await admin.call(`/knowledges/${id}`, { method: 'DELETE' });

    expect(await KnowledgeModel.exists({ _id: id })).toBeNull();
    expect(hasVector(id)).toBe(false);
  });

  it('empties the settings cache', async () => {
    const setting = await SettingModel.create({ key: 'ADMIN_REMOVED_SETTING', value: 1 });
    await getAllSettings(); // fills the one-hour cache, which now holds the setting

    await admin.call(`/settings/${setting._id.toString()}`, { method: 'DELETE' });

    expect(await getAllSettings()).not.toHaveProperty('ADMIN_REMOVED_SETTING');
  });

  it('applies a ban as soon as it is created, and lifts it as soon as it is removed, through the ban cache', async () => {
    const ip = '198.51.100.99';
    expect(await isIpBanned(ip)).toBe(false);

    const body = { reason: 'spam', type: 'IP', value: ip };
    const created = await admin.json<{ _id: string }>('/bans', { body, method: 'POST' });
    expect(await isIpBanned(ip)).toBe(true);

    await admin.call(`/bans/${created.body._id}`, { method: 'DELETE' });
    expect(await isIpBanned(ip)).toBe(false);
  });

  it('answers 404 to an absent document, and 400 to an invalid id', async () => {
    const absent = new mongoose.Types.ObjectId().toString();

    expect((await admin.call(`/messages/${absent}`, { method: 'DELETE' })).status).toBe(404);
    expect((await admin.call('/messages/123', { method: 'DELETE' })).status).toBe(400);
  });
});

describe('POST /api/admin/:resource/bulk-delete', () => {
  it('removes each document through its hooks, and counts those that existed', async () => {
    const ids = [await createKnowledge('admin_bulk_1'), await createKnowledge('admin_bulk_2')];
    const absent = new mongoose.Types.ObjectId().toString();

    const response = await admin.json<AdminBulkDeleteResponse>('/knowledges/bulk-delete', {
      body: { ids: [...ids, absent] },
      method: 'POST',
    });

    expect(response).toStrictEqual({ body: { deleted: 2 }, status: 200 });
    expect(await KnowledgeModel.countDocuments({ _id: { $in: ids } })).toBe(0);
    expect(ids.filter(hasVector)).toStrictEqual([]);
  });

  it.each([
    ['no id', { ids: [] }],
    ['an invalid id', { ids: ['123'] }],
    ['an operator', { ids: { $ne: null } }],
    ['another key', { filter: {}, ids: [new mongoose.Types.ObjectId().toString()] }],
  ])('answers 400 to %s, and removes nothing', async (_case, body) => {
    const count = await KnowledgeModel.countDocuments();

    expect((await admin.call('/knowledges/bulk-delete', { body, method: 'POST' })).status).toBe(400);
    expect(await KnowledgeModel.countDocuments()).toBe(count);
  });

  it('answers 404 to an unknown resource', async () => {
    const body = { ids: [new mongoose.Types.ObjectId().toString()] };

    expect((await admin.call('/unknown/bulk-delete', { body, method: 'POST' })).status).toBe(404);
  });
});
