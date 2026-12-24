import type { AdminStats } from '@cv-assistant/contract/admin.ts';

/**
 * GET /api/admin/stats (src/controllers/dbController/stats): the figures of the dashboard, also over the old
 * incomplete documents that `strict: false` collections hold, and the nulls MongoDB answers for them.
 */
import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { UserModel } from '../../src/models/user.ts';
import { useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
const admin = useAdminApi();

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day of a date as the aggregations name it: YYYY-MM-DD in UTC. */
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

describe('GET /api/admin/stats', () => {
  it('answers the figures of the dashboard', async () => {
    await UserModel.create({});

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    expect(body.nbUsers).toBeGreaterThanOrEqual(1);
    expect(body.nbNewUserPerDayEvolution).toBeInstanceOf(Array);
  });

  it('answers null durations for a day whose only message has no repliedAt', async () => {
    const createdAt = new Date(Date.now() - 3 * DAY_MS);
    // written past Mongoose, as an old document that the chat left incomplete
    await MessageModel.collection.insertOne({
      createdAt,
      receivedAt: createdAt,
      responseId: 'R_GREETING',
      updatedAt: createdAt,
    });

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    expect(body.messageProcessDurationPerDayEvolution?.find((day) => day.date === dayOf(createdAt))).toStrictEqual({
      date: dayOf(createdAt),
      processDurationAvg: null,
      processDurationMax: null,
      processDurationMin: null,
      processDurationPercentile: [null, null, null],
    });
  });

  it('counts a conversation without messages array as empty, and a user without conversations array', async () => {
    const now = new Date();
    await ConversationModel.collection.insertOne({ createdAt: now, updatedAt: now });
    await UserModel.collection.insertOne({ createdAt: now, updatedAt: now });

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    expect(body.averageConversationLength).toBe(0);
    expect(body.averageConversationLengthPerDayEvolution.find((day) => day.date === dayOf(now))).toStrictEqual({
      average: 0,
      date: dayOf(now),
    });
  });

  it('keeps each series to its window, leaving out older documents and those without date', async () => {
    const now = new Date();
    const twoYearsAgo = new Date(Date.UTC(now.getUTCFullYear() - 2, now.getUTCMonth(), now.getUTCDate()));
    // the bound of the code: UTC midnight one month ago
    const oneMonthAgo = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, now.getUTCDate()));
    // the fields that the other conditions of the pipelines match on, so that only the date leaves them out
    const fields = { intent: { displayName: 'greeting' }, questionId: 'Q_GREETING' };
    await MessageModel.collection.insertMany(
      [RESPONSE_ID.R_CONTACT_SIMPLE, RESPONSE_ID.R_LLM].flatMap((responseId) => [
        { ...fields, createdAt: twoYearsAgo, responseId, updatedAt: twoYearsAgo },
        { ...fields, responseId },
      ]),
    );
    await ConversationModel.collection.insertMany([{ createdAt: twoYearsAgo, updatedAt: twoYearsAgo }, {}]);
    await UserModel.collection.insertMany([{ createdAt: twoYearsAgo, updatedAt: twoYearsAgo }, {}]);

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    const series = [
      body.averageConversationLengthPerDayEvolution,
      body.originPerDayEvolution,
      body.nbFallbackNErrorPerDayEvolution,
      body.nbUserAskContactPerDayEvolution,
      body.nbNewUserPerDayEvolution,
      body.nbLiveConversationPerDayEvolutionLastYear,
      body.nbLiveConversationPerDayEvolutionLastMonth,
      body.nbQuestionIdPerDayEvolution,
      body.nbResponseIdPerDayEvolution,
      body.messageProcessDurationPerDayEvolution ?? [],
      body.nbLlmResponsePerDayEvolution ?? [],
      body.pricePerDayEvolution ?? [],
    ];
    for (const days of series) {
      expect(days.map((day) => day.date)).not.toContain(dayOf(twoYearsAgo));
      expect(days.map((day) => day.date)).not.toContain(null);
    }
    expect(body.nbLiveConversationPerDayEvolutionLastMonth.every((day) => day.date >= dayOf(oneMonthAgo))).toBe(true);
  });

  it('counts as fallbacks of a day the answers of a spent LLM quota and the old fallback answers', async () => {
    const createdAt = new Date(Date.now() - 5 * DAY_MS);
    await MessageModel.collection.insertMany(
      [RESPONSE_ID.R_LLM_QUOTA, RESPONSE_ID.R_FALLBACK, RESPONSE_ID.R_LLM_TIMEOUT, RESPONSE_ID.R_LLM].map(
        (responseId) => ({ createdAt, responseId, updatedAt: createdAt }),
      ),
    );

    const { body } = await admin.json<AdminStats>('/stats');

    expect(body.nbFallbackNErrorPerDayEvolution.find((day) => day.date === dayOf(createdAt))).toStrictEqual({
      date: dayOf(createdAt),
      isError: 0,
      isFallback: 2,
      isLlmTimeout: 1,
    });
  });

  it('counts the distinct users who asked for contact each day', async () => {
    await MessageModel.deleteMany({ responseId: RESPONSE_ID.R_CONTACT_SIMPLE }); // left by the tests above
    const today = new Date();
    const yesterday = new Date(today.getTime() - DAY_MS);
    const [first, second] = await UserModel.create([{}, {}]);
    const [firstConversation, secondConversation] = await ConversationModel.create([
      { user: first?._id },
      { user: second?._id },
    ]);
    const gone = new mongoose.Types.ObjectId(); // a conversation deleted since
    const contact = (conversation: mongoose.Types.ObjectId | undefined, createdAt: Date) => ({
      conversation,
      createdAt,
      responseId: RESPONSE_ID.R_CONTACT_SIMPLE,
      updatedAt: createdAt,
    });
    await MessageModel.collection.insertMany([
      // today: two users, the first one twice
      contact(firstConversation?._id, today),
      contact(firstConversation?._id, today),
      contact(secondConversation?._id, today),
      // yesterday: the first user, and two messages whose conversation is gone
      contact(firstConversation?._id, yesterday),
      contact(gone, yesterday),
      contact(gone, yesterday),
    ]);

    const { body } = await admin.json<AdminStats>('/stats');

    const countOf = (date: Date) => body.nbUserAskContactPerDayEvolution.find((day) => day.date === dayOf(date))?.count;
    expect(countOf(today)).toBe(2);
    expect(countOf(yesterday)).toBe(2);
  });

  it('answers null generations left when a global limit setting is not a number', async () => {
    // the live one-hour cache that getSettings reads
    const settings = (await getAllSettings()) as { LLM_LARGE_MODEL_GLOBAL_LIMIT?: unknown };
    const limit = settings.LLM_LARGE_MODEL_GLOBAL_LIMIT;
    settings.LLM_LARGE_MODEL_GLOBAL_LIMIT = 'unlimited';
    try {
      const { body, status } = await admin.json<AdminStats>('/stats');

      expect(status).toBe(200);
      expect(body.nbLlmLargeGenerationRemaining).toBeNull();
      expect(body.nbLlmSlimGenerationRemaining).toStrictEqual(expect.any(Number));
    } finally {
      settings.LLM_LARGE_MODEL_GLOBAL_LIMIT = limit;
    }
  });
});
