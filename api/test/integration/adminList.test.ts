/** The lists of the admin: their filters, their order, their pages, and the queries that they refuse. */
import type { AdminListResponse, AdminWriteError } from '@cv-assistant/contract/admin.ts';

import { Types } from 'mongoose';
import { beforeAll, describe, expect, it } from 'vitest';

import { BanModel } from '../../src/models/ban.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
const admin = useAdminApi();

const CONVERSATION = new Types.ObjectId();

const typed = (text: string) => ({ content: { payload: '', text }, type: 'DEFAULT' });

/** The messages of one conversation, by the name that the tests give them. */
const MESSAGES = {
  cached: {
    createdAt: '2026-11-05T10:00:00Z',
    generated: false,
    responseId: 'R_LLM',
    semanticCacheCreated: false,
    userMessage: typed('cached'),
  },
  contact: {
    createdAt: '2026-11-03T23:30:00Z',
    responseId: 'R_SEND_CONTACT_SIMPLE',
    userMessage: { content: { email: 'sam@example.com' }, type: 'CONTACT_SIMPLE_SEND' },
  },
  error: { createdAt: '2026-11-01T10:00:00Z', responseId: 'R_ERROR', userMessage: typed('crash') },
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
  quota: { createdAt: '2026-11-07T10:00:00Z', responseId: 'R_LLM_QUOTA', userMessage: typed('one more') },
  timeout: { createdAt: '2026-11-06T10:00:00Z', responseId: 'R_LLM_TIMEOUT', userMessage: typed('slow') },
};
const messageNames = new Map<string, string>();

beforeAll(async () => {
  const messages = Object.entries(MESSAGES).map(([name, { createdAt, ...fields }]) => {
    const id = new Types.ObjectId();
    messageNames.set(String(id), name);
    const date = new Date(createdAt);
    return { _id: id, conversation: CONVERSATION, createdAt: date, responses: [], updatedAt: date, ...fields };
  });
  await MessageModel.collection.insertMany(messages); // not through Mongoose, which would date them from now
  await BanModel.create([
    { active: true, reason: 'spam', type: 'IP', value: '10.0.0.1' },
    { active: true, reason: 'spam', type: 'IP', value: '2001:db8::1000' },
    { active: false, reason: 'spam', type: 'IP_REGEX', value: String.raw`^10\.` },
    { active: true, reason: 'spam', type: 'COUNTRY', value: 'FR' },
  ]);
});

/** Gives the names of the messages that match the filters, oldest first. */
async function listMessages(filters: string) {
  const path = `/messages?filters.conversation=${String(CONVERSATION)}&sortBy=createdAt&direction=asc&${filters}`;
  const { body } = await admin.json<AdminListResponse<{ _id: string }>>(path);
  return body.items.map(({ _id }) => messageNames.get(_id));
}

describe('the list of messages', () => {
  it.each([
    ['isError=true', ['error']],
    ['isError=false', ['fallback', 'contact', 'generated', 'cached', 'timeout', 'quota']],
    ['isQuotaSpent=true', ['fallback', 'quota']],
    ['isContact=true', ['contact']],
    // the payload of a typed message is empty, or absent from an old one
    ['isFreeText=true', ['error', 'generated', 'cached', 'timeout', 'quota']],
    ['llm=generated', ['generated']],
    ['llm=cached', ['cached']],
    ['llm=timeout', ['timeout']],
    ['llm=quota', ['quota']],
  ])('should hold only the matching ones when filtered by %s', async (filter, expected) => {
    expect(await listMessages(`filters.${filter}`)).toStrictEqual(expected);
  });

  it('should hold only those that match both when two filters read the same field', async () => {
    const errorAndFallback = await listMessages('filters.isError=true&filters.responseId=R_FALLBACK');
    const generatedByLlm = await listMessages('filters.llm=generated&filters.responseId=R_LLM');

    expect(errorAndFallback).toStrictEqual([]);
    expect(generatedByLlm).toStrictEqual(['generated']);
  });

  it('should be filtered by answer, and by a range of days whose last one counts', async () => {
    const answeredByLlm = await listMessages('filters.responseId=R_LLM');
    const ofTwoDays = await listMessages('filters.createdAt.from=2026-11-02&filters.createdAt.to=2026-11-03');

    expect(answeredByLlm).toStrictEqual(['generated', 'cached']);
    expect(ofTwoDays).toStrictEqual(['fallback', 'contact']);
  });

  it('should give the page and the order asked for, and count the messages of every page', async () => {
    const path = `/messages?filters.conversation=${String(CONVERSATION)}&sortBy=createdAt&direction=desc`;

    const { body } = await admin.json<AdminListResponse<{ _id: string }>>(`${path}&page=2&perPage=2`);

    expect(body.total).toBe(7);
    expect(body.items.map(({ _id }) => messageNames.get(_id))).toStrictEqual(['cached', 'generated']);
  });

  it('should give only the fields that the admin shows in it', async () => {
    const { body } = await admin.json<AdminListResponse<{ _id: string }>>('/messages?filters.llm=generated');

    const { _id: id, ...fields } = body.items[0] ?? { _id: '' };
    expect(messageNames.get(id)).toBe('generated');
    expect(fields).toStrictEqual({
      conversation: String(CONVERSATION),
      createdAt: '2026-11-04T10:00:00.000Z',
      responseId: 'R_LLM',
      updatedAt: '2026-11-04T10:00:00.000Z',
      userMessage: { content: { text: 'no payload key' } },
    });
  });
});

describe('the list of bans', () => {
  it.each([
    ['a text, whatever its case', 'filters.value=fr', ['FR']],
    // as a wildcard, the dot would match 1000 too
    ['a text with a dot, taken as it is', 'filters.value=10.0', ['10.0.0.1']],
    ['a type', 'filters.type=IP_REGEX', [String.raw`^10\.`]],
    ['a state', 'filters.active=false', [String.raw`^10\.`]],
  ])('should hold only the matching ones when filtered by %s', async (_filter, query, expected) => {
    const { body } = await admin.json<AdminListResponse<{ value: string }>>(`/bans?${query}`);

    expect(body.items.map(({ value }) => value)).toStrictEqual(expected);
  });

  it('should count the bans that match the filter, on every page and not in the whole collection', async () => {
    const { body } = await admin.json<AdminListResponse<unknown>>('/bans?filters.type=IP&perPage=1');

    expect(body.total).toBe(2);
  });
});

describe('a list', () => {
  it.each([
    ['a MongoDB operator', '/knowledges?filters.key%5B%24ne%5D=x'],
    ['an unknown filter', '/knowledges?filters.secret=x'],
    ['the same parameter twice', '/knowledges?page=1&page=2'],
    ['an invalid id', '/messages?filters.conversation=123'],
  ])('should be refused when its query holds %s', async (_problem, path) => {
    const { body, status } = await admin.json<AdminWriteError>(path);

    expect(status).toBe(400);
    expect(body.error).toBe('Invalid request');
  });

  it('should not exist when the collection is unknown, even under a name that every object has', async () => {
    const response = await admin.json('/__proto__');

    expect(response).toStrictEqual({ body: { error: 'Unknown collection' }, status: 404 });
  });
});
