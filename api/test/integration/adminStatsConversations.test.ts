/** The users and the conversations in the dashboard of the admin. */
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { getStats } from '../../src/controllers/dbController/stats/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { MONDAY, SATURDAY, useEmptyDashboardOnMonday } from './helpers/dashboard.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
useEmptyDashboardOnMonday();

describe('the dashboard', () => {
  it('should count all the users, the conversations and the messages', async () => {
    await UserModel.collection.insertOne({});
    await ConversationModel.collection.insertMany([{}, {}]);
    await MessageModel.collection.insertMany([{}, {}, {}]);

    const stats = await getStats();

    expect(stats).toMatchObject({ conversationCount: 2, messageCount: 3, userCount: 1 });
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

  it('should give the average length of the conversations of each day, by their last change', async () => {
    await ConversationModel.collection.insertMany([
      { messages: [1, 2, 3, 4], updatedAt: SATURDAY },
      { messages: [5], updatedAt: SATURDAY },
      { createdAt: SATURDAY, messages: [6, 7, 8], updatedAt: MONDAY },
    ]);

    const { averageConversationLengthPerDay } = await getStats();

    expect(averageConversationLengthPerDay.slice(-3)).toStrictEqual([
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

    const { conversationsByCountry } = await getStats();

    expect(conversationsByCountry).toStrictEqual([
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

    const { conversationsByOrigin } = await getStats();

    expect(conversationsByOrigin).toStrictEqual([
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

    const { originsPerDay } = await getStats();

    expect(originsPerDay.slice(-3)).toStrictEqual([
      { date: '2026-03-14', origins: { github: 1, linkedin: 2 } },
      { date: '2026-03-15' },
      { date: '2026-03-16', origins: { Unspecified: 1 } },
    ]);
  });

  it('should count an empty origin, which a page without the parameter `o` stores, like a missing one', async () => {
    await ConversationModel.collection.insertMany([{ createdAt: MONDAY, origin: '' }, { createdAt: MONDAY }]);

    const { conversationsByOrigin, originsPerDay } = await getStats();

    expect(conversationsByOrigin).toStrictEqual([{ count: 2, origin: 'Unspecified' }]);
    expect(originsPerDay.at(-1)).toStrictEqual({ date: '2026-03-16', origins: { Unspecified: 2 } });
  });

  it('should count an origin even when it holds a null byte, which MongoDB refuses in the name of a field', async () => {
    await ConversationModel.collection.insertOne({ createdAt: MONDAY, origin: 'linked\0in' });

    const { originsPerDay } = await getStats();

    expect(originsPerDay.at(-1)).toStrictEqual({ date: '2026-03-16', origins: { 'linked\0in': 1 } });
  });

  it('should give 0 when no user asked for the contact form in a day', async () => {
    await MessageModel.collection.insertOne({ createdAt: SATURDAY, responseId: 'R_CONTACT_SIMPLE' });

    const { contactingUsersPerDay } = await getStats();

    expect(contactingUsersPerDay.slice(-3)).toStrictEqual([
      { count: 1, date: '2026-03-14' },
      { count: 0, date: '2026-03-15' },
      { count: 0, date: '2026-03-16' },
    ]);
  });

  it('should count the new users of each day', async () => {
    await UserModel.collection.insertMany([{ createdAt: SATURDAY }, { createdAt: SATURDAY }, { createdAt: MONDAY }]);

    const { newUsersPerDay } = await getStats();

    expect(newUsersPerDay.slice(-3)).toStrictEqual([
      { count: 2, date: '2026-03-14' },
      { date: '2026-03-15' },
      { count: 1, date: '2026-03-16' },
    ]);
  });

  it('should count a conversation once in each day when it got messages', async () => {
    const first = new Types.ObjectId();
    const second = new Types.ObjectId();
    await MessageModel.collection.insertMany([
      { conversation: first, createdAt: SATURDAY },
      { conversation: first, createdAt: SATURDAY },
      { conversation: second, createdAt: SATURDAY },
      { conversation: first, createdAt: MONDAY },
    ]);

    const stats = await getStats();

    const lastDays = [
      { count: 2, date: '2026-03-14' },
      { count: 0, date: '2026-03-15' },
      { count: 1, date: '2026-03-16' },
    ];
    expect(stats.liveConversationsPerDayLastMonth.slice(-3)).toStrictEqual(lastDays);
    expect(stats.liveConversationsPerDayLastYear.slice(-3)).toStrictEqual(lastDays);
  });
});
