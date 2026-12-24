/**
 * The users and the conversations of the dashboard (src/controllers/dbController/stats), over documents that each test
 * inserts on a Saturday and a Monday: the Sunday between them shows what a day without activity gives.
 */
import { Types } from 'mongoose';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { getStats } from '../../src/controllers/dbController/stats/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

const SATURDAY = new Date('2026-03-14T10:00:00.000Z');
const MONDAY = new Date('2026-03-16T10:00:00.000Z');
const FIRST_CONVERSATION = new Types.ObjectId('0000000000000000000000c1');
const SECOND_CONVERSATION = new Types.ObjectId('0000000000000000000000c2');

beforeAll(() => {
  vi.useFakeTimers({ now: new Date('2026-03-16T12:00:00.000Z'), toFake: ['Date'] });
});

beforeEach(async () => {
  await ConversationModel.collection.deleteMany();
  await MessageModel.collection.deleteMany();
  await UserModel.collection.deleteMany();
});

describe('getStats', () => {
  it('should count the users, the conversations and the messages', async () => {
    await UserModel.collection.insertOne({});
    await ConversationModel.collection.insertMany([{}, {}]);
    await MessageModel.collection.insertMany([{}, {}, {}]);

    const stats = await getStats();

    expect(stats).toMatchObject({ nbConversations: 2, nbMessages: 3, nbUsers: 1 });
  });

  it('should give the average length of the conversations', async () => {
    await ConversationModel.collection.insertMany([{ messages: [1, 2, 3, 4] }, { messages: [5] }]);

    const { averageConversationLength } = await getStats();

    expect(averageConversationLength).toBe(2.5);
  });

  it('should give an average length of 0 when there is no conversation', async () => {
    const { averageConversationLength } = await getStats();

    expect(averageConversationLength).toBe(0);
  });

  it('should give the average length of the conversations by the day of their last change', async () => {
    await ConversationModel.collection.insertMany([
      { messages: [1, 2, 3, 4], updatedAt: SATURDAY },
      { messages: [5], updatedAt: SATURDAY },
      { createdAt: SATURDAY, messages: [6, 7, 8], updatedAt: MONDAY },
    ]);

    const { averageConversationLengthPerDayEvolution } = await getStats();

    expect(averageConversationLengthPerDayEvolution.slice(-3)).toStrictEqual([
      { average: 2.5, date: '2026-03-14' },
      { date: '2026-03-15' },
      { average: 3, date: '2026-03-16' },
    ]);
  });

  it('should count the conversations by country, the most frequent first', async () => {
    await ConversationModel.collection.insertMany([
      { ip: { country: 'Spain' } },
      { ip: { country: null } },
      {},
      { ip: { country: 'France' } },
      { ip: { country: 'France' } },
      { ip: { country: 'France' } },
    ]);

    const { ipCountryRepartition } = await getStats();

    expect(ipCountryRepartition).toStrictEqual([
      { count: 3, country: 'France' },
      { count: 2, country: 'Unspecified' },
      { count: 1, country: 'Spain' },
    ]);
  });

  it('should count the conversations by origin, the most frequent first', async () => {
    await ConversationModel.collection.insertMany([
      { origin: 'github' },
      { origin: 'linkedin' },
      { origin: 'linkedin' },
      {},
      {},
      {},
    ]);

    const { originRepartition } = await getStats();

    expect(originRepartition).toStrictEqual([
      { count: 3, origin: 'Unspecified' },
      { count: 2, origin: 'linkedin' },
      { count: 1, origin: 'github' },
    ]);
  });

  it('should count the new conversations of each day by origin', async () => {
    await ConversationModel.collection.insertMany([
      { createdAt: SATURDAY, origin: 'linkedin' },
      { createdAt: SATURDAY, origin: 'linkedin' },
      { createdAt: SATURDAY, origin: 'github' },
      { createdAt: MONDAY },
    ]);

    const { originPerDayEvolution } = await getStats();

    expect(originPerDayEvolution.slice(-3)).toStrictEqual([
      { date: '2026-03-14', origins: { github: 1, linkedin: 2 } },
      { date: '2026-03-15' },
      { date: '2026-03-16', origins: { Unspecified: 1 } },
    ]);
  });

  it('should count an origin that holds a null byte', async () => {
    await ConversationModel.collection.insertOne({ createdAt: MONDAY, origin: 'linked\0in' });

    const { originPerDayEvolution } = await getStats();

    expect(originPerDayEvolution.at(-1)).toStrictEqual({ date: '2026-03-16', origins: { 'linked\0in': 1 } });
  });

  it('should give 0 users who asked for contact on a day without any', async () => {
    await MessageModel.collection.insertOne({ createdAt: SATURDAY, responseId: 'R_CONTACT_SIMPLE' });

    const { nbUserAskContactPerDayEvolution } = await getStats();

    expect(nbUserAskContactPerDayEvolution.slice(-3)).toStrictEqual([
      { count: 1, date: '2026-03-14' },
      { count: 0, date: '2026-03-15' },
      { count: 0, date: '2026-03-16' },
    ]);
  });

  it('should count the new users of each day', async () => {
    await UserModel.collection.insertMany([{ createdAt: SATURDAY }, { createdAt: SATURDAY }, { createdAt: MONDAY }]);

    const { nbNewUserPerDayEvolution } = await getStats();

    expect(nbNewUserPerDayEvolution.slice(-3)).toStrictEqual([
      { count: 2, date: '2026-03-14' },
      { date: '2026-03-15' },
      { count: 1, date: '2026-03-16' },
    ]);
  });

  it('should count a conversation once for each day when it has a message', async () => {
    await MessageModel.collection.insertMany([
      { conversation: FIRST_CONVERSATION, createdAt: SATURDAY },
      { conversation: FIRST_CONVERSATION, createdAt: SATURDAY },
      { conversation: SECOND_CONVERSATION, createdAt: SATURDAY },
      { conversation: FIRST_CONVERSATION, createdAt: MONDAY },
    ]);

    const stats = await getStats();

    expect(stats.nbLiveConversationPerDayEvolutionLastMonth.slice(-3)).toStrictEqual([
      { count: 2, date: '2026-03-14' },
      { count: 0, date: '2026-03-15' },
      { count: 1, date: '2026-03-16' },
    ]);
    expect(stats.nbLiveConversationPerDayEvolutionLastYear.slice(-3)).toStrictEqual([
      { count: 2, date: '2026-03-14' },
      { count: 0, date: '2026-03-15' },
      { count: 1, date: '2026-03-16' },
    ]);
  });
});
