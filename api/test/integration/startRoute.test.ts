/** The first call of the page, before its socket: it opens or resumes a conversation, unless the visitor is refused. */
import type { StartResponse } from '@cv-assistant/contract/payloads.ts';

import i18next from 'i18next';
import _ from 'lodash';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { clearBanCache } from '../../src/controllers/banController.ts';
import { getIpData } from '../../src/controllers/ipController.ts';
import { initI18n } from '../../src/infra/i18n.ts';
import { rateLimiters } from '../../src/infra/rateLimiters.ts';
import { BanModel } from '../../src/models/ban.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { apiRouter } from '../../src/routes/index.ts';
import { useRouter } from '../helpers/httpServer.ts';
import { useTestDatabase } from './helpers/database.ts';
import { changeSetting } from './helpers/settings.ts';

useTestDatabase();
const request = useRouter(apiRouter, '/api');

/** An IP may call the route 3 times a second, and all the tests call it from the same one. */
const forgetCalls = () => rateLimiters.startPerIp.memory.delete('127.0.0.1');

beforeEach(async () => {
  await BanModel.deleteMany({});
  clearBanCache();
  await forgetCalls();
});

async function callStart(body?: object): Promise<{ body: unknown; status: number }> {
  const response = await request('/start', {
    ...(body && { body: JSON.stringify(body) }),
    headers: { 'content-type': 'application/json', 'user-agent': 'vitest' },
    method: 'POST',
  });
  return { body: await response.json(), status: response.status };
}

/** Opens the page of a visitor who is not refused. */
async function start(body: object): Promise<StartResponse> {
  const response = await callStart(body);
  expect(response.status).toBe(200);
  return response.body as StartResponse;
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

/** What the page gets of the exchange of saveExchange: the question now has the language of its answer. */
const SAVED_EXCHANGE = [
  { content: { content: { text: 'Saved question' }, language: 'fr', type: 'DEFAULT' }, isUser: true },
  { content: 'Saved answer.', isUser: false },
];

const messagesOf = ({ responses }: StartResponse) => responses.map((message) => _.pick(message, ['content', 'isUser']));

describe('POST /api/start', () => {
  it('should open a conversation, and save where the visitor comes from, when they are new', async () => {
    vi.mocked(getIpData).mockResolvedValueOnce({ city: 'Testville', country: 'FR', region: 'Test' });
    await changeSetting('ORIGIN_QUERY_MAX_LENGTH', 8);

    const opened = await start({ language: 'fr', origin: '  linkedin-post' });

    expect(opened).toMatchObject({ buttons: [], input: null, responses: [] });
    const conversation = await ConversationModel.findById(opened.conversationId).lean();
    expect(conversation).toMatchObject({
      ip: { city: 'Testville', country: 'FR', region: 'Test' },
      language: 'fr',
      origin: 'linkedin', // trimmed, then cut at ORIGIN_QUERY_MAX_LENGTH
      userAgent: 'vitest',
    });
    expect(await UserModel.findById(conversation?.user).lean()).toMatchObject({ secret: opened.userSecret });
  });

  it('should resume the conversation, with its messages, when the visitor comes back', async () => {
    const { conversationId, userSecret } = await start({ language: 'en' });
    await saveExchange(conversationId);

    const resumed = await start({ conversationId, language: 'en', userSecret });

    expect(resumed).toMatchObject({ conversationId, userSecret });
    expect(messagesOf(resumed)).toStrictEqual(SAVED_EXCHANGE);
    // a page that lost its connection before the answer still has to change its language
    expect(resumed).toMatchObject({ language: 'fr', languageSource: 'detection' });
  });

  it('should open a new conversation when the visitor asks for the one of somebody else', async () => {
    const somebody = await start({ language: 'en' });
    const visitor = await start({ language: 'en' });

    const opened = await start({
      conversationId: somebody.conversationId,
      language: 'en',
      userSecret: visitor.userSecret,
    });

    expect(opened.userSecret).toBe(visitor.userSecret);
    expect(opened.conversationId).not.toBe(somebody.conversationId);
    expect(opened.conversationId).not.toBe(visitor.conversationId);
    expect((await UserModel.findOne({ secret: visitor.userSecret }).lean())?.conversations).toHaveLength(2);
  });

  it('should give the messages of the former conversations with a new one when the visitor asks for all', async () => {
    const visitor = await start({ language: 'en' });
    await saveExchange(visitor.conversationId);
    const somebody = await start({ language: 'en' });

    // the conversation of somebody else: a new one opens
    const opened = await start({
      allConversations: true,
      conversationId: somebody.conversationId,
      language: 'en',
      userSecret: visitor.userSecret,
    });

    expect(opened.conversationId).not.toBe(visitor.conversationId);
    expect(messagesOf(opened)).toStrictEqual(SAVED_EXCHANGE);
    expect((await UserModel.findOne({ secret: visitor.userSecret }).lean())?.conversations).toHaveLength(2);
  });

  it('should give the headline of the page in both languages, whatever the visitor asks for', async () => {
    const opened = await start({ language: 'en' });
    const ids = { conversationId: opened.conversationId, userSecret: opened.userSecret };
    const resumed = await start({ ...ids, language: 'fr' });
    const withAllConversations = await start({ ...ids, allConversations: true, language: 'en' });

    const headline = {
      en: 'Fictional developer\nAvailable for fictional missions',
      fr: 'Développeur fictif\nDisponible pour des missions fictives',
    };
    expect(opened.headline).toStrictEqual(headline);
    expect(resumed.headline).toStrictEqual(headline);
    expect(withAllConversations.headline).toStrictEqual(headline);
  });

  it.each([
    ['are missing', undefined],
    ['are empty', ''],
  ])('should give no headline when its texts %s', async (_problem, headline) => {
    i18next.addResources('en', 'message', { headline });
    i18next.addResources('fr', 'message', { headline });
    onTestFinished(initI18n);

    const opened = await start({ language: 'en' });
    const withAllConversations = await start({ allConversations: true, language: 'en', userSecret: opened.userSecret });

    expect(opened).not.toHaveProperty('headline');
    expect(withAllConversations).not.toHaveProperty('headline');
  });

  it('should give each visitor a secret of their own', async () => {
    const somebody = await start({ language: 'en' });
    const visitor = await start({ language: 'en' });

    expect(visitor.userSecret).toMatch(/^[\w-]{43}$/); // 32 random bytes
    expect(visitor.userSecret).not.toBe(somebody.userSecret);
  });
});

describe('POST /api/start, for a stranger', () => {
  it('should open the conversation of a new visitor when they know only the ids of somebody', async () => {
    const somebody = await start({ language: 'en' });
    await saveExchange(somebody.conversationId);
    const userId = String(await UserModel.findOne({ secret: somebody.userSecret }).distinct('_id'));

    const opened = await start({
      allConversations: true,
      conversationId: somebody.conversationId,
      language: 'en',
      userId,
      userSecret: userId,
    });

    expect(opened.userSecret).not.toBe(somebody.userSecret);
    expect(opened.conversationId).not.toBe(somebody.conversationId);
    expect(opened.responses).toStrictEqual([]);
  });

  it.each([
    ['is missing', undefined],
    ['is null', null],
    ['is a MongoDB operator', { $ne: null }],
  ])('should open the conversation of a new visitor when the secret %s', async (_problem, userSecret) => {
    // a user stored before the secrets has none, which must not match a missing one
    await UserModel.collection.insertOne({ conversations: [] });
    const usersBefore = await UserModel.countDocuments();

    const opened = await start({ allConversations: true, language: 'en', userSecret });

    expect(await UserModel.countDocuments()).toBe(usersBefore + 1);
    expect(opened.responses).toStrictEqual([]);
  });

  it.each([
    ['a MongoDB operator', { $ne: null }],
    ['malformed', 'aaaaaaaaaaaa'], // MongoDB would read 12 characters as an id
  ])(
    'should open a new conversation of the visitor when the conversation id is %s',
    async (_problem, conversationId) => {
      const visitor = await start({ language: 'en' });

      const opened = await start({ conversationId, language: 'en', userSecret: visitor.userSecret });

      expect(opened.userSecret).toBe(visitor.userSecret);
      expect(opened.conversationId).not.toBe(visitor.conversationId);
    },
  );
});

describe('POST /api/start, for a visitor who is refused', () => {
  it('should answer 400 when the language is missing', async () => {
    const response = await callStart({});

    expect(response).toStrictEqual({ body: 'Missing language', status: 400 });
  });

  it('should answer 400 when there is no body, which Express leaves undefined', async () => {
    const response = await callStart();

    expect(response).toStrictEqual({ body: 'Missing language', status: 400 });
  });

  it('should answer 403 when their IP is banned', async () => {
    await BanModel.create({ reason: 'test', type: 'IP_REGEX', value: String.raw`^127\.0\.` });

    const response = await callStart({ language: 'en' });

    expect(response).toStrictEqual({ body: 'Forbidden', status: 403 });
  });

  it('should answer 403 when they are new and their country is banned', async () => {
    await BanModel.create({ reason: 'test', type: 'COUNTRY', value: 'ZZ' });
    vi.mocked(getIpData).mockResolvedValueOnce({ city: null, country: 'zz', region: null });

    const response = await callStart({ language: 'en' });

    expect(response).toStrictEqual({ body: 'Forbidden', status: 403 });
  });

  it('should answer 429 when their IP calls for the 4th time in a second', async () => {
    const statuses: number[] = [];
    while (statuses.length < 4) statuses.push((await callStart({ language: 'en' })).status);

    expect(statuses).toStrictEqual([200, 200, 200, 429]);
  });
});
