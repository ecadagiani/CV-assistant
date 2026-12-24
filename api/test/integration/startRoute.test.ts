/**
 * POST /api/start (src/routes/startRoute/index.ts): the first call of the client, which creates or
 * resumes the visitor and the conversation before the socket opens. The handler is called with
 * a fake request and response, as Express would call it.
 */
import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { clearBanCache, getIpData } from '../../src/controllers/ipController.ts';
import { rateLimiters } from '../../src/infra/rateLimiters.ts';
import { BanModel } from '../../src/models/ban.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { startRoute } from '../../src/routes/startRoute/index.ts';
import { withHeadline } from '../helpers/headline.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

type StartResponse = {
  buttons: unknown[];
  conversationId: string;
  headline?: unknown;
  input: unknown;
  responses: { content: unknown; isUser: boolean }[];
  userId: string;
};

const IP = '10.60.0.1';

beforeEach(async () => {
  clearBanCache();
  await rateLimiters.startPerIp.rateLimiter.delete(IP); // 3 calls per second per IP
});

async function start(body: Record<string, unknown> | undefined): Promise<{ body: unknown; status: number }> {
  const result = { body: undefined as unknown, status: 200 };
  const response = {
    json(json: unknown) {
      // the documents of the route are serialized as the client receives them
      result.body = JSON.parse(JSON.stringify(json)) as unknown;
      return response;
    },
    status(code: number) {
      result.status = code;
      return response;
    },
  };
  const request = { body, get: (header: string) => (header === 'User-Agent' ? 'vitest' : undefined), ip: IP };
  // only what the route reads of a request and a response
  await startRoute(request as unknown as Request, response as unknown as Response);
  return result;
}

async function startOk(body: Record<string, unknown>): Promise<StartResponse> {
  const { body: json, status } = await start(body);
  expect(status).toBe(200);
  return json as StartResponse;
}

/** Saves a question and its answer in a conversation, as the chat does for a French one asked on the English page. */
async function saveExchange(conversationId: string): Promise<void> {
  const message = await MessageModel.create({
    conversation: conversationId,
    language: 'fr',
    languageSource: 'detection',
    responses: [{ content: 'Saved answer.', type: 'TEXT_RESPONSE' }],
    userMessage: { content: { text: 'Saved question' }, language: 'en', type: 'DEFAULT' },
  });
  await ConversationModel.updateOne({ _id: conversationId }, { $push: { messages: message._id } });
}

/** What the route sends back for the exchange of saveExchange: its question has the language of its answer. */
const SAVED_EXCHANGE = [
  [true, { content: { text: 'Saved question' }, language: 'fr', type: 'DEFAULT' }],
  [false, 'Saved answer.'],
];

function exchangesOf(json: StartResponse): unknown[][] {
  return json.responses.map((response) => [response.isUser, response.content]);
}

describe('POST /api/start', () => {
  it('creates a visitor and a conversation with the location of the IP', async () => {
    vi.mocked(getIpData).mockResolvedValueOnce({ city: 'Testville', country: 'FR', region: 'Test' });

    const json = await startOk({ language: 'fr', origin: `  linkedin${'x'.repeat(300)}` });

    expect(json).toMatchObject({ buttons: [], input: null, responses: [] });
    const conversation = await ConversationModel.findById(json.conversationId).lean();
    expect(conversation).toMatchObject({
      ip: { city: 'Testville', country: 'FR', region: 'Test' },
      language: 'fr',
      userAgent: 'vitest',
    });
    expect(conversation?.origin).toHaveLength(256); // trimmed, then cut at ORIGIN_QUERY_MAX_LENGTH
    expect(String(conversation?.user)).toBe(json.userId);
  });

  it('resumes the conversation of a returning visitor with its messages', async () => {
    const first = await startOk({ language: 'en' });
    await saveExchange(first.conversationId);

    const resumed = await startOk({ conversationId: first.conversationId, language: 'en', userId: first.userId });

    expect([resumed.userId, resumed.conversationId]).toStrictEqual([first.userId, first.conversationId]);
    expect(exchangesOf(resumed)).toStrictEqual(SAVED_EXCHANGE);
    // for a page that lost the connection before the answer
    expect(resumed).toMatchObject({ language: 'fr', languageSource: 'detection' });
  });

  it('opens a new conversation when the conversation belongs to another visitor', async () => {
    const owner = await startOk({ language: 'en' });
    const other = await startOk({ language: 'en' });

    const json = await startOk({ conversationId: owner.conversationId, language: 'en', userId: other.userId });

    expect(json.userId).toBe(other.userId);
    expect(json.conversationId).not.toBe(owner.conversationId);
    expect(json.conversationId).not.toBe(other.conversationId);
    expect((await UserModel.findById(other.userId).lean())?.conversations).toHaveLength(2);
  });

  it('sends the messages of the former conversations with a new conversation, when asked for all of them', async () => {
    const first = await startOk({ language: 'en' });
    await saveExchange(first.conversationId);
    const stranger = await startOk({ language: 'en' });

    // a conversation of another visitor: the route opens a new one for this visitor
    const json = await startOk({
      allConversations: true,
      conversationId: stranger.conversationId,
      language: 'en',
      userId: first.userId,
    });

    expect(json.conversationId).not.toBe(first.conversationId);
    expect(exchangesOf(json)).toStrictEqual(SAVED_EXCHANGE);
    expect((await UserModel.findById(first.userId).lean())?.conversations).toHaveLength(2);
  });

  it('sends the headline to a new visitor, a returning one, and one who asks for all the conversations', async () => {
    const first = await startOk({ language: 'en' });
    const ids = { conversationId: first.conversationId, userId: first.userId };
    const resumed = await startOk({ ...ids, language: 'fr' });
    const withHistory = await startOk({ ...ids, allConversations: true, language: 'en' });

    const headline = {
      en: 'Fictional developer\nAvailable for fictional missions',
      fr: 'Développeur fictif\nDisponible pour des missions fictives',
    };
    expect([first, resumed, withHistory].map((json) => json.headline)).toStrictEqual([headline, headline, headline]);
  });

  it.each([
    ['no key', {}],
    ['empty texts', { en: '', fr: '' }],
  ])('sends no headline when the resources have %s for it', async (_case, headline) => {
    await withHeadline(headline, async () => {
      const first = await startOk({ language: 'en' });
      const withHistory = await startOk({ allConversations: true, language: 'en', userId: first.userId });

      expect(first).not.toHaveProperty('headline');
      expect(withHistory).not.toHaveProperty('headline');
    });
  });

  it.each([
    ['operator objects', { $ne: null }, { $ne: null }],
    ['malformed strings', 'abc', 'aaaaaaaaaaaa'],
  ])('treats ids sent as %s as absent, without the data of another visitor', async (_case, userId, conversationId) => {
    const other = await startOk({ language: 'en' });
    await saveExchange(other.conversationId);

    for (const ids of [{ userId }, { conversationId }, { conversationId, userId }]) {
      await rateLimiters.startPerIp.rateLimiter.delete(IP);
      const existingUsers = (await UserModel.distinct('_id')).map(String);
      const json = await startOk({ allConversations: true, language: 'en', ...ids });

      // a new visitor, never one already saved
      expect(existingUsers).not.toContain(json.userId);
      expect(json.responses).toStrictEqual([]);
    }
  });

  it('refuses a call without language', async () => {
    expect(await start({})).toStrictEqual({ body: 'Missing language', status: 400 });
  });

  it('refuses a call without a JSON body, which Express 5 leaves undefined', async () => {
    expect(await start(undefined)).toStrictEqual({ body: 'Missing language', status: 400 });
  });

  it('refuses a banned IP', async () => {
    await BanModel.create({ reason: 'test', type: 'IP_REGEX', value: '^10\\.60\\.' });
    try {
      expect(await start({ language: 'en' })).toStrictEqual({ body: 'Forbidden', status: 403 });
    } finally {
      await BanModel.deleteMany({});
    }
  });

  it('refuses a new visitor from a banned country', async () => {
    await BanModel.create({ reason: 'test', type: 'COUNTRY', value: 'ZZ' });
    vi.mocked(getIpData).mockResolvedValueOnce({ city: null, country: 'zz', region: null });
    try {
      expect(await start({ language: 'en' })).toStrictEqual({ body: 'Forbidden', status: 403 });
    } finally {
      await BanModel.deleteMany({});
    }
  });

  it('refuses the 4th call of an IP within a second', async () => {
    const statuses = [];
    for (let index = 0; index < 4; index += 1) statuses.push((await start({ language: 'en' })).status);

    expect(statuses).toStrictEqual([200, 200, 200, 429]);
  });
});
