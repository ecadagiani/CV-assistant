import type { AdminStats } from '@cv-assistant/contract/admin.ts';

/**
 * GET /api/admin/stats (src/controllers/dbController/stats): the figures of the dashboard, also over the old
 * incomplete documents that `strict: false` collections hold, and the nulls MongoDB answers for them.
 */
import { describe, expect, it } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import Conversation from '../../src/models/conversation/index.ts';
import Message from '../../src/models/message/index.ts';
import User from '../../src/models/user/index.ts';
import { useAdminApi } from '../helpers/adminClient.ts';
import { useTestDatabase } from '../helpers/database.ts';

useTestDatabase();
const admin = useAdminApi();

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day of a date as the aggregations name it: YYYY-MM-DD in UTC. */
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

describe('GET /api/admin/stats', () => {
  it('answers the figures of the dashboard', async () => {
    await User.create({});

    const { body, status } = await admin.json<AdminStats>('/stats');

    expect(status).toBe(200);
    expect(body.nbUsers).toBeGreaterThanOrEqual(1);
    expect(body.nbNewUserPerDayEvolution).toBeInstanceOf(Array);
  });

  it('answers null durations for a day whose only message has no repliedAt', async () => {
    const createdAt = new Date(Date.now() - 3 * DAY_MS);
    // written past Mongoose, as an old document that the chat left incomplete
    await Message.collection.insertOne({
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
    await Conversation.collection.insertOne({ createdAt: now, updatedAt: now });
    await User.collection.insertOne({ createdAt: now, updatedAt: now });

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
    const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate());
    // the bound of the code: local midnight one month ago
    const oneMonthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
    // the fields that the other conditions of the pipelines match on, so that only the date leaves them out
    const fields = { intent: { displayName: 'greeting' }, questionId: 'Q_GREETING' };
    await Message.collection.insertMany(
      [RESPONSE_ID.R_CONTACT_SIMPLE, RESPONSE_ID.R_LLM].flatMap((responseId) => [
        { ...fields, createdAt: twoYearsAgo, responseId, updatedAt: twoYearsAgo },
        { ...fields, responseId },
      ]),
    );
    await Conversation.collection.insertMany([{ createdAt: twoYearsAgo, updatedAt: twoYearsAgo }, {}]);
    await User.collection.insertMany([{ createdAt: twoYearsAgo, updatedAt: twoYearsAgo }, {}]);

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
