/** What goes with a document that the admin deletes, and what stays. The deletes of several at once have their own file. */
import type { AdminListResponse } from '@cv-assistant/contract/admin.ts';

import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { isIpBanned } from '../../src/controllers/banController.ts';
import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { UserModel } from '../../src/models/user.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { storedVector } from './helpers/fakeVectorStore.ts';

useTestDatabase();
const admin = useAdminApi();

/** Long before the deletions, so that a new date would show. */
const LAST_UPDATE = new Date('2026-03-16T12:00:00.000Z');

function deleteDocument(path: string) {
  return admin.call(path, { method: 'DELETE' });
}

/** Stores a message, and gives its id. */
async function createMessage(conversation?: Types.ObjectId): Promise<Types.ObjectId> {
  const message = await MessageModel.create({ conversation, responses: [] });
  return message._id;
}

/** The questions that led to a semantic cache, each with the id of its message. */
async function questionsOf(cacheId: Types.ObjectId) {
  const cache = await SemanticCacheModel.findById(cacheId).lean();
  return cache?.queries.map(({ message, question }) => [question, message]);
}

describe('a deleted user', () => {
  it('should go with their conversations and their messages', async () => {
    const user = new UserModel();
    const messages = [await createMessage(), await createMessage()];
    const conversation = await ConversationModel.create({ messages, user: user._id });
    user.conversations = [conversation._id];
    await user.save();

    const { status } = await deleteDocument(`/users/${String(user._id)}`);

    expect(status).toBe(204);
    expect(await UserModel.exists({ _id: user._id })).toBeNull();
    expect(await ConversationModel.exists({ _id: conversation._id })).toBeNull();
    expect(await MessageModel.countDocuments({ _id: { $in: messages } })).toBe(0);
  });

  it('should leave their LLM limiter, whose counts still weigh on the month and on their IP', async () => {
    const user = await UserModel.create({});
    const limiter = await LlmLimiterModel.create({
      ipAddress: '198.51.100.1',
      largeModelCount: 3,
      largeModelLimit: 5,
      slimModelCount: 2,
      slimModelLimit: 10,
      user: user._id,
    });

    await deleteDocument(`/users/${String(user._id)}`);

    expect(await UserModel.exists({ _id: user._id })).toBeNull();
    expect(await LlmLimiterModel.findById(limiter._id).lean()).toMatchObject({ largeModelCount: 3, slimModelCount: 2 });
  });
});

describe('a deleted conversation', () => {
  it('should go with its messages', async () => {
    const messages = [await createMessage(), await createMessage()];
    const conversation = await ConversationModel.create({ messages });

    const { status } = await deleteDocument(`/conversations/${String(conversation._id)}`);

    expect(status).toBe(204);
    expect(await ConversationModel.exists({ _id: conversation._id })).toBeNull();
    expect(await MessageModel.countDocuments({ _id: { $in: messages } })).toBe(0);
  });

  it('should be taken out of the conversations of its user', async () => {
    const user = new UserModel();
    const kept = await ConversationModel.create({ user: user._id });
    const deleted = await ConversationModel.create({ user: user._id });
    user.conversations = [kept._id, deleted._id];
    await user.save();

    await deleteDocument(`/conversations/${String(deleted._id)}`);

    expect((await UserModel.findById(user._id).lean())?.conversations).toStrictEqual([kept._id]);
  });

  it('should leave the last update of its user, by which the nightly clean deletes the users', async () => {
    const user = new UserModel({ updatedAt: LAST_UPDATE });
    const conversation = await ConversationModel.create({ user: user._id });
    user.conversations = [conversation._id];
    await user.save({ timestamps: false });

    await deleteDocument(`/conversations/${String(conversation._id)}`);

    const stored = await UserModel.findById(user._id).lean();
    expect(stored).toMatchObject({ conversations: [], updatedAt: LAST_UPDATE });
  });

  it('should leave its questions in the semantic cache, without their message', async () => {
    const deletedMessage = await createMessage();
    const keptMessage = await createMessage();
    const deleted = await ConversationModel.create({ messages: [deletedMessage] });
    await ConversationModel.create({ messages: [keptMessage] });
    const cache = await SemanticCacheModel.create({
      queries: [
        { message: deletedMessage, question: 'Who are you?' },
        { message: keptMessage, question: 'Hello?' },
      ],
    });

    const { status } = await deleteDocument(`/conversations/${String(deleted._id)}`);

    expect(status).toBe(204);
    expect(await questionsOf(cache._id)).toStrictEqual([
      ['Who are you?', undefined],
      ['Hello?', keptMessage],
    ]);
  });
});

describe('a deleted message', () => {
  it('should be taken out of its conversation, whose last update stays, and out of the semantic cache', async () => {
    const conversation = new ConversationModel({ updatedAt: LAST_UPDATE });
    const first = await createMessage(conversation._id);
    const deleted = await createMessage(conversation._id);
    const last = await createMessage(conversation._id);
    conversation.messages = [first, deleted, last];
    await conversation.save({ timestamps: false });
    const cache = await SemanticCacheModel.create({
      queries: [
        { message: deleted, question: 'Who are you?' },
        { message: last, question: 'Hello?' },
      ],
    });

    const { status } = await deleteDocument(`/messages/${String(deleted)}`);

    expect(status).toBe(204);
    const stored = await ConversationModel.findById(conversation._id).lean();
    expect(stored?.messages).toStrictEqual([first, last]);
    expect(stored?.updatedAt).toStrictEqual(LAST_UPDATE);
    const { body } = await admin.json<AdminListResponse<{ _id: string; messages: unknown[] }>>('/conversations');
    expect(body.items.find(({ _id }) => _id === String(conversation._id))?.messages).toHaveLength(2);
    expect(await questionsOf(cache._id)).toStrictEqual([
      ['Who are you?', undefined],
      ['Hello?', last],
    ]);
  });
});

describe('a deleted knowledge entry', () => {
  it('should go with its vector', async () => {
    await populateKnowledgeBase([{ key: 'admin_deleted', text: 'A deleted entry.' }]);
    const entry = await KnowledgeModel.findOne({ key: 'admin_deleted' });
    expect(storedVector('knowledges', entry?._id)).toBeDefined();

    await deleteDocument(`/knowledges/${String(entry?._id)}`);

    expect(await KnowledgeModel.exists({ key: 'admin_deleted' })).toBeNull();
    expect(storedVector('knowledges', entry?._id)).toBeUndefined();
  });
});

describe('a deleted setting', () => {
  it('should be forgotten at once, though the API keeps the settings in memory for an hour', async () => {
    const setting = { key: 'ADMIN_DELETED_SETTING', value: 1 };
    const { body } = await admin.json<{ _id: string }>('/settings', { body: setting, method: 'POST' });
    expect(await getAllSettings()).toHaveProperty('ADMIN_DELETED_SETTING');

    await deleteDocument(`/settings/${body._id}`);

    expect(await getAllSettings()).not.toHaveProperty('ADMIN_DELETED_SETTING');
  });
});

describe('a ban', () => {
  it('should start as it is created and end as it is deleted, though the API keeps the bans in memory', async () => {
    const ban = { reason: 'spam', type: 'IP', value: '198.51.100.99' };
    expect(await isIpBanned(ban.value)).toBe(false);

    const { body } = await admin.json<{ _id: string }>('/bans', { body: ban, method: 'POST' });
    expect(await isIpBanned(ban.value)).toBe(true);

    await deleteDocument(`/bans/${body._id}`);
    expect(await isIpBanned(ban.value)).toBe(false);
  });
});

describe('a deletion', () => {
  it('should answer 404 when no document has the id, and 400 when the id is invalid', async () => {
    const unknownId = await deleteDocument(`/messages/${String(new Types.ObjectId())}`);
    const invalidId = await deleteDocument('/messages/123');

    expect(unknownId.status).toBe(404);
    expect(invalidId.status).toBe(400);
  });
});
