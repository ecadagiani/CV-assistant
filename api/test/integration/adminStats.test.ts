/** The dashboard of the admin through its route, over the old and incomplete documents that a database gathers. */
import type { AdminStats } from '@cv-assistant/contract/admin.ts';

import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { MONDAY, SATURDAY, useEmptyDashboard } from './helpers/dashboard.ts';
import { useTestDatabase } from './helpers/database.ts';
import { changeSetting } from './helpers/settings.ts';

useTestDatabase();
const admin = useAdminApi();
useEmptyDashboard();

const TWO_YEARS_AGO = new Date('2024-03-16T00:00:00.000Z');
const SUNDAY = new Date('2026-03-15T10:00:00.000Z');

describe('GET /api/admin/stats', () => {
  it('should give the figures of the dashboard', async () => {
    await UserModel.create({});

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    expect(body.nbUsers).toBe(1);
    expect(body.nbNewUserPerDayEvolution).toBeInstanceOf(Array);
  });

  it('should give null durations for a day when its only message was never answered', async () => {
    await MessageModel.collection.insertOne({ createdAt: SATURDAY, receivedAt: SATURDAY, responseId: 'R_GREETING' });

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    expect(body.messageProcessDurationPerDayEvolution?.at(-3)).toStrictEqual({
      date: '2026-03-14',
      processDurationAvg: null,
      processDurationMax: null,
      processDurationMin: null,
      processDurationPercentile: [null, null, null],
    });
  });

  it('should count a conversation as empty when it has no list of messages', async () => {
    await ConversationModel.collection.insertOne({ createdAt: MONDAY, updatedAt: MONDAY });
    // a user without a list of conversations must not break the route either
    await UserModel.collection.insertOne({ createdAt: MONDAY, updatedAt: MONDAY });

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    expect(body.averageConversationLength).toBe(0);
    expect(body.averageConversationLengthPerDayEvolution.at(-1)).toStrictEqual({ average: 0, date: '2026-03-16' });
  });

  it('should leave out of every daily series the documents that are too old, and those without a date', async () => {
    // only the date leaves these messages out: their other fields are those that the series look for
    const fields = { intent: { displayName: 'greeting' }, questionId: 'Q_GREETING' };
    await MessageModel.collection.insertMany([
      { ...fields, createdAt: TWO_YEARS_AGO, responseId: 'R_CONTACT_SIMPLE' },
      { ...fields, responseId: 'R_CONTACT_SIMPLE' },
      { ...fields, createdAt: TWO_YEARS_AGO, responseId: 'R_LLM' },
      { ...fields, responseId: 'R_LLM' },
    ]);
    await ConversationModel.collection.insertMany([{ createdAt: TWO_YEARS_AGO, updatedAt: TWO_YEARS_AGO }, {}]);
    await UserModel.collection.insertMany([{ createdAt: TWO_YEARS_AGO, updatedAt: TWO_YEARS_AGO }, {}]);

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    const series = Object.entries(body).filter(([name]) => name.includes('PerDay'));
    expect(series).toHaveLength(12);
    const dates = series.flatMap(([, days]) => (days as { date: string }[]).map(({ date }) => date));
    expect(dates).not.toContain('2024-03-16');
    expect(dates).not.toContain(null);
    expect(body.nbLiveConversationPerDayEvolutionLastMonth[0]?.date).toBe('2026-02-16');
  });

  it('should count as fallbacks the answers of a spent LLM quota, under their former id too', async () => {
    await MessageModel.collection.insertMany([
      { createdAt: SATURDAY, responseId: 'R_LLM_QUOTA' },
      { createdAt: SATURDAY, responseId: 'R_FALLBACK' },
      { createdAt: SATURDAY, responseId: 'R_LLM_TIMEOUT' },
      { createdAt: SATURDAY, responseId: 'R_LLM' },
    ]);

    const { body } = await admin.json<AdminStats>('/stats');

    expect(body.nbFallbackNErrorPerDayEvolution.at(-3)).toStrictEqual({
      date: '2026-03-14',
      isError: 0,
      isFallback: 2,
      isLlmTimeout: 1,
    });
  });

  it('should count once in a day each user who asked for the contact form', async () => {
    const [first, second] = await UserModel.create([{}, {}]);
    const ofFirst = await ConversationModel.create({ user: first?._id });
    const ofSecond = await ConversationModel.create({ user: second?._id });
    const deleted = new Types.ObjectId();
    const requests = [
      { conversation: ofFirst._id, createdAt: MONDAY },
      { conversation: ofFirst._id, createdAt: MONDAY },
      { conversation: ofSecond._id, createdAt: MONDAY },
      { conversation: ofFirst._id, createdAt: SUNDAY },
      // their users are unknown now: they count as one
      { conversation: deleted, createdAt: SUNDAY },
      { conversation: deleted, createdAt: SUNDAY },
    ];
    await MessageModel.collection.insertMany(
      requests.map((request) => ({ ...request, responseId: 'R_CONTACT_SIMPLE' })),
    );

    const { body } = await admin.json<AdminStats>('/stats');

    expect(body.nbUserAskContactPerDayEvolution.slice(-2)).toStrictEqual([
      { count: 2, date: '2026-03-15' },
      { count: 2, date: '2026-03-16' },
    ]);
  });

  it('should give null for the LLM answers left when their limit in the settings is not a number', async () => {
    await changeSetting('LLM_LARGE_MODEL_GLOBAL_LIMIT', 'unlimited');

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    expect(body.nbLlmLargeGenerationRemaining).toBeNull();
    expect(body.nbLlmSlimGenerationRemaining).toStrictEqual(expect.any(Number));
  });
});
