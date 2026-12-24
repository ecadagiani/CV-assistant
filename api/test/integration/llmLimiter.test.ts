/**
 * LLM quotas stored in MongoDB (src/controllers/llmController/limiter.ts): the per-user limits,
 * lowered when the month's global budget would be exceeded, and the limiter of a conversation.
 * Default settings (src/controllers/settingController/defaults.ts): user limits 5 large / 15 slim, minimums 2 / 2, global limits 1000 / 6000.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MODEL_SIZE } from '../../src/constants.ts';
import {
  getAverageLlmUserPerDay,
  getLlmLimiterForConversation,
  getLlmUserLimit,
  getModelFromLimiter,
  getTokenConsumedForMonth,
  incrementModelCount,
} from '../../src/controllers/llmController/limiter.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

// 20 days until the end of the month: getDaysUntilEndOfMonth reads the clock, not the date argument
const NOW = new Date(2026, 2, 11, 12);

async function createLimiters(count: number, fields: Record<string, number> = {}): Promise<void> {
  const user = await UserModel.create({});
  await LlmLimiterModel.create(
    Array.from({ length: count }, (_, index) => ({
      ipAddress: `10.40.0.${String(index)}`,
      largeModelLimit: 5,
      slimModelLimit: 15,
      user: user._id,
      ...fields,
    })),
  );
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  await LlmLimiterModel.deleteMany({});
});

afterEach(() => {
  vi.useRealTimers();
});

describe('getLlmUserLimit', () => {
  it('gives the default user limits when nobody used the LLM in the last 14 days', async () => {
    expect(await getAverageLlmUserPerDay(NOW)).toBe(0);
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 5, slimModelLimit: 15 });
  });

  it('keeps the default limits while the estimated usage fits in the global budget', async () => {
    await createLimiters(14); // 1 user per day: 20 more users estimated, 100 large and 300 slim uses

    expect(await getAverageLlmUserPerDay(NOW)).toBe(1);
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 5, slimModelLimit: 15 });
  });

  it.each([
    // [large uses this month, expected large limit]: the rest of the budget shared by the 20 estimated users
    [950, 3], // round(50 / 20)
    [990, 2], // round(10 / 20) = 1, raised to the minimum
    [1000, 0], // budget spent
    [1200, 0],
  ])('lowers the large model limit when %i uses are already spent', async (spent, expected) => {
    await createLimiters(13);
    await createLimiters(1, { largeModelCount: spent });

    expect(await getTokenConsumedForMonth(NOW)).toStrictEqual({ totalLarge: spent, totalSlim: 0 });
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: expected, slimModelLimit: 15 });
  });

  it('counts the days until the end of the month from the clock, not from the date argument', async () => {
    vi.setSystemTime(new Date(2026, 2, 30, 12)); // 1 day left by the clock, 20 by the date argument
    await createLimiters(13);
    await createLimiters(1, { largeModelCount: 950 });

    // characterization of a bug: with the 20 days of NOW the limit would be 3, as in the table above
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 5, slimModelLimit: 15 });
  });

  it('lowers the slim model limit the same way', async () => {
    await createLimiters(13);
    await createLimiters(1, { slimModelCount: 5800 });

    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 5, slimModelLimit: 10 }); // round(200 / 20)
  });

  it('counts only the limiters updated this month', async () => {
    await createLimiters(14);
    await LlmLimiterModel.collection.insertOne({
      largeModelCount: 5000,
      updatedAt: new Date(2026, 1, 27),
    });

    expect(await getTokenConsumedForMonth(NOW)).toStrictEqual({ totalLarge: 0, totalSlim: 0 });
  });
});

describe('getLlmLimiterForConversation', () => {
  async function createConversation(ipAddress: string) {
    const user = await UserModel.create({});
    return ConversationModel.create({ ip: { address: ipAddress }, user: user._id });
  }

  it('creates a limiter with the current user limits for a new visitor', async () => {
    const conversation = await createConversation('10.41.0.1');

    const limiter = await getLlmLimiterForConversation(conversation);

    expect(limiter.toObject()).toMatchObject({
      ipAddress: '10.41.0.1',
      largeModelCount: 0,
      largeModelLimit: 5,
      slimModelCount: 0,
      slimModelLimit: 15,
    });
    expect(String(limiter.user)).toBe(String(conversation.user));
  });

  it('reuses the limiter of another user with the same IP', async () => {
    const first = await getLlmLimiterForConversation(await createConversation('10.41.0.2'));
    await incrementModelCount(first, MODEL_SIZE.LARGE);

    const second = await getLlmLimiterForConversation(await createConversation('10.41.0.2'));

    expect(String(second._id)).toBe(String(first._id));
    expect(second.largeModelCount).toBe(1);
  });

  it('resets the counts of a limiter last used in a previous month and more than 15 days ago', async () => {
    const conversation = await createConversation('10.41.0.3');
    const limiter = await getLlmLimiterForConversation(conversation);
    await LlmLimiterModel.collection.updateOne(
      { _id: limiter._id },
      { $set: { largeModelCount: 5, largeModelLimit: 1, slimModelCount: 15, updatedAt: new Date(2026, 1, 20) } },
    );

    const reset = await getLlmLimiterForConversation(conversation);

    expect(reset.toObject()).toMatchObject({ largeModelCount: 0, largeModelLimit: 5, slimModelCount: 0 });
  });

  it('keeps the counts of a limiter used in the previous month but less than 15 days ago', async () => {
    const conversation = await createConversation('10.41.0.4');
    const limiter = await getLlmLimiterForConversation(conversation);
    await LlmLimiterModel.collection.updateOne(
      { _id: limiter._id },
      { $set: { largeModelCount: 5, updatedAt: new Date(2026, 1, 27) } },
    );

    const kept = await getLlmLimiterForConversation(conversation);

    expect(kept.largeModelCount).toBe(5);
  });
});

describe('getModelFromLimiter', () => {
  it.each([
    [{}, { model: 'openai:gpt-6.2-sol', modelSize: MODEL_SIZE.LARGE }],
    [{ largeModelCount: 5 }, { model: 'openai:gpt-6-luna', modelSize: MODEL_SIZE.SLIM }],
    [
      { largeModelCount: 5, slimModelCount: 15 },
      { model: null, modelSize: null },
    ],
  ])('picks the model from the counts %o', async (counts, expected) => {
    const limiter = new LlmLimiterModel({ largeModelLimit: 5, slimModelLimit: 15, ...counts });

    expect(await getModelFromLimiter(limiter)).toStrictEqual(expected);
  });
});
