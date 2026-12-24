import type { AdminListResponse, AdminMeta, AdminWriteError } from '@cv-assistant/contract/admin.ts';

/**
 * The reads of the admin (src/routes/adminRoute/resourceRouter/read.ts): filters, computed filters of the
 * messages, sort, pagination, show with its populated references, and the refused queries.
 */
import mongoose from 'mongoose';
import { beforeAll, describe, expect, it } from 'vitest';

import { BanModel } from '../../src/models/ban.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
const admin = useAdminApi();

type Item = { _id: string } & Record<string, unknown>;

const CONVERSATION = new mongoose.Types.ObjectId();
const free = (text: string) => ({ content: { payload: '', text }, type: 'DEFAULT' });

/** The messages of one conversation, by name; inserted without Mongoose, so that the dates are kept. */
const MESSAGES = {
  cached: {
    createdAt: '2026-11-05T10:00:00Z',
    generated: false,
    responseId: 'R_LLM',
    semanticCacheCreated: false,
    userMessage: free('cached'),
  },
  contact: {
    createdAt: '2026-11-03T23:30:00Z',
    responseId: 'R_SEND_CONTACT_SIMPLE',
    userMessage: { content: { email: 'sam@example.com' }, type: 'CONTACT_SIMPLE_SEND' },
  },
  error: { createdAt: '2026-11-01T10:00:00Z', responseId: 'R_ERROR', userMessage: free('crash') },
  fallback: {
    createdAt: '2026-11-02T10:00:00Z',
    responseId: 'R_FALLBACK',
    userMessage: { content: { payload: 'who_is_eden' }, type: 'DEFAULT' },
  },
  generated: {
    createdAt: '2026-11-04T10:00:00Z',
    generated: true,
    responseId: 'R_LLM',
    semanticCacheCreated: true,
    userMessage: { content: { text: 'no payload key' }, type: 'DEFAULT' },
  },
  quota: { createdAt: '2026-11-07T10:00:00Z', responseId: 'R_LLM_QUOTA', userMessage: free('one more') },
  timeout: { createdAt: '2026-11-06T10:00:00Z', responseId: 'R_LLM_TIMEOUT', userMessage: free('slow') },
};
type MessageName = keyof typeof MESSAGES;
const ids = new Map<string, MessageName>();

/** The names of the messages of CONVERSATION that a query lists, oldest first. */
async function listMessages(query: string): Promise<MessageName[]> {
  const path = `/messages?filters.conversation=${CONVERSATION.toString()}&sortBy=createdAt&direction=asc&${query}`;
  const { body } = await admin.json<AdminListResponse<Item>>(path);
  return body.items.map((item) => ids.get(item._id) ?? 'error');
}

beforeAll(async () => {
  const documents = Object.entries(MESSAGES).map(([name, { createdAt, ...fields }]) => {
    const id = new mongoose.Types.ObjectId();
    ids.set(id.toString(), name as MessageName);
    const date = new Date(createdAt);
    return { _id: id, conversation: CONVERSATION, createdAt: date, responses: [], updatedAt: date, ...fields };
  });
  await MessageModel.collection.insertMany(documents);
  await BanModel.create([
    { active: true, reason: 'spam', type: 'IP', value: '10.0.0.1' },
    { active: false, reason: 'spam', type: 'IP_REGEX', value: String.raw`^10\.` },
    { active: true, reason: 'spam', type: 'COUNTRY', value: 'FR' },
  ]);
});

describe('GET /api/admin/meta', () => {
  it('declares the filters and the default sort of the 8 resources, and the URL of the chat', async () => {
    const { body } = await admin.json<AdminMeta>('/meta');

    expect(Object.keys(body.filters).sort()).toStrictEqual([
      'bans',
      'conversations',
      'knowledges',
      'llm-limiters',
      'messages',
      'semantic-caches',
      'settings',
      'users',
    ]);
    expect(body.filters.messages).toMatchObject({ createdAt: 'date', isError: 'boolean', isFreeText: 'boolean' });
    expect(body.filters.messages['llm']).toStrictEqual({ enum: ['cached', 'generated', 'quota', 'timeout'] });
    expect(body.filters.bans['type']).toStrictEqual({ enum: ['COUNTRY', 'IP', 'IP_REGEX'] });
    expect(body.defaultSorts.conversations).toStrictEqual({ by: 'updatedAt', direction: 'desc' });
    expect(body.defaultSorts.settings).toStrictEqual({ by: 'key', direction: 'asc' });
    expect(body.frontUrl).toBe('http://localhost:3000');
  });
});

describe('GET /api/admin/messages', () => {
  it.each([
    ['isError=true', ['error']],
    ['isError=false', ['fallback', 'contact', 'generated', 'cached', 'timeout', 'quota']],
    ['isFallback=true', ['fallback', 'quota']],
    ['isContact=true', ['contact']],
    // the payload of a typed message is saved as '', or absent from an old message
    ['isFreeText=true', ['error', 'generated', 'cached', 'timeout', 'quota']],
    ['llm=generated', ['generated']],
    ['llm=cached', ['cached']],
    ['llm=timeout', ['timeout']],
    ['llm=quota', ['quota']],
  ])('applies the computed filter %s', async (filter, expected) => {
    expect(await listMessages(`filters.${filter}`)).toStrictEqual(expected);
  });

  it('applies both a computed filter and a direct filter on the same field', async () => {
    expect(await listMessages('filters.isError=true&filters.responseId=R_FALLBACK')).toStrictEqual([]);
    expect(await listMessages('filters.llm=generated&filters.responseId=R_LLM')).toStrictEqual(['generated']);
  });

  it('filters by an enumeration and by a range of days, the last day included', async () => {
    expect(await listMessages('filters.responseId=R_LLM')).toStrictEqual(['generated', 'cached']);
    expect(await listMessages('filters.createdAt.from=2026-11-02&filters.createdAt.to=2026-11-03')).toStrictEqual([
      'fallback',
      'contact',
    ]);
  });

  it('sorts and paginates, and counts every matching message', async () => {
    const path = `/messages?filters.conversation=${CONVERSATION.toString()}&sortBy=createdAt&direction=desc`;
    const { body } = await admin.json<AdminListResponse<Item>>(`${path}&page=2&perPage=2`);

    expect(body.total).toBe(7);
    expect(body.items.map((item) => ids.get(item._id))).toStrictEqual(['cached', 'generated']);
  });

  it('returns only the list fields', async () => {
    const { body } = await admin.json<AdminListResponse<Item>>('/messages?filters.llm=generated');
    const { _id: id, ...fields } = body.items[0] ?? { _id: '' };

    expect(ids.get(id)).toBe('generated');
    expect(fields).toStrictEqual({
      conversation: CONVERSATION.toString(),
      createdAt: '2026-11-04T10:00:00.000Z',
      responseId: 'R_LLM',
      updatedAt: '2026-11-04T10:00:00.000Z',
      userMessage: { content: { text: 'no payload key' } },
    });
  });
});

describe('GET /api/admin/bans', () => {
  it.each([
    ['a text, case-insensitive and escaped', 'filters.value=fr', ['FR']],
    ['a text with regex characters, matched as they are', 'filters.value=10.0', ['10.0.0.1']],
    ['an enumeration', 'filters.type=IP_REGEX', [String.raw`^10\.`]],
    ['a boolean', 'filters.active=false', [String.raw`^10\.`]],
  ])('filters by %s', async (_case, query, expected) => {
    const { body } = await admin.json<AdminListResponse<{ value: string } & Item>>(`/bans?${query}`);

    expect(body.items.map((ban) => ban.value)).toStrictEqual(expected);
  });
});

describe('refused list queries', () => {
  it.each([
    ['an operator in a filter', '/knowledges?filters.key%5B%24ne%5D=x'],
    ['an undeclared path', '/knowledges?filters.secret=x'],
    ['a repeated parameter', '/knowledges?page=1&page=2'],
    ['an invalid id', '/messages?filters.conversation=123'],
  ])('answers 400 to %s', async (_case, path) => {
    const { body, status } = await admin.json<AdminWriteError>(path);

    expect(status).toBe(400);
    expect(body.error).toBe('Invalid request');
  });

  it('answers 404 to an unknown resource', async () => {
    expect(await admin.json('/__proto__')).toStrictEqual({ body: { error: 'Unknown resource' }, status: 404 });
  });
});

describe('GET /api/admin/:resource/:id', () => {
  it('populates the conversations of a user and the messages of a conversation', async () => {
    const user = await UserModel.create({});
    const message = await MessageModel.create({ questionId: 'Q_HELLO', responseId: 'R_HELLO', responses: [] });
    const conversation = await ConversationModel.create({ messages: [message._id], user: user._id });
    await UserModel.updateOne({ _id: user._id }, { conversations: [conversation._id] });

    const shownUser = await admin.json<{ conversations: object[] }>(`/users/${user._id.toString()}`);
    const shown = await admin.json<{ messages: object[] }>(`/conversations/${conversation._id.toString()}`);

    expect(Object.keys(shownUser.body.conversations[0] ?? {}).sort()).toStrictEqual([
      '_id',
      'createdAt',
      'messages',
      'updatedAt',
    ]);
    expect(shown.body.messages).toStrictEqual([
      { _id: message._id.toString(), questionId: 'Q_HELLO', responseId: 'R_HELLO' },
    ]);
  });

  it('gives the ids of the knowledges of a message', async () => {
    const knowledge = new mongoose.Types.ObjectId();
    const message = await MessageModel.create({ knowledges: [knowledge], responseId: 'R_LLM' });

    const { body } = await admin.json<Item>(`/messages/${message._id.toString()}`);

    expect(body['knowledges']).toStrictEqual([knowledge.toString()]);
  });

  it('gives the tools called for a message', async () => {
    const toolCalls = [{ input: { query: 'Robin' }, name: 'search_knowledge' }];
    const message = await MessageModel.create({ responseId: 'R_LLM', toolCalls });

    const { body } = await admin.json<Item>(`/messages/${message._id.toString()}`);

    expect(body['toolCalls']).toStrictEqual(toolCalls);
  });

  it('answers 400 to an invalid id, and 404 to an absent document', async () => {
    expect((await admin.call('/messages/not-an-id')).status).toBe(400);
    expect((await admin.call(`/messages/${new mongoose.Types.ObjectId().toString()}`)).status).toBe(404);
  });
});
