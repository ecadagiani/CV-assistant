/**
 * The quota of the LLM: 5 answers of the large model for each visitor, then 15 of the slim one. When the budget of the
 * month (1000 and 6000) runs short, the visitors share what is left: at least 2 answers of the large model and 3 of the
 * slim one each, and none once it is spent.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { MODEL_SIZE } from '../../src/constants.ts';
import {
  countAnswersOfMonth,
  findOrCreateLimiter,
  getAverageLlmUserPerDay,
  getLlmUserLimit,
  incrementModelCount,
} from '../../src/controllers/llmController/limiter.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { UserModel } from '../../src/models/user.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

/** 20 days before the end of the month. */
const NOW = new Date(2026, 2, 11, 12);

beforeAll(async () => {
  // for the whole file: the settings that the API keeps in memory
  Object.assign(await getAllSettings(), {
    LLM_LARGE_MODEL_GLOBAL_LIMIT: 1000,
    LLM_LARGE_MODEL_USER_LIMIT: 5,
    LLM_LARGE_MODEL_USER_MIN: 2,
    LLM_SLIM_MODEL_GLOBAL_LIMIT: 6000,
    LLM_SLIM_MODEL_USER_LIMIT: 15,
    LLM_SLIM_MODEL_USER_MIN: 3,
  });
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  await LlmLimiterModel.deleteMany({});
});

afterEach(() => {
  vi.useRealTimers();
});

/** Stores the limiters of visitors who used the LLM today. 14 of them make an average of one a day, over 14 days. */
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

describe('the limits of a new visitor', () => {
  it('should be the default ones when nobody has used the LLM in the last 14 days', async () => {
    expect(await getAverageLlmUserPerDay(NOW)).toBe(0);
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 5, slimModelLimit: 15 });
  });

  it('should be the default ones when the budget covers the visitors expected until the end of the month', async () => {
    await createLimiters(14); // 20 more to come, for 100 large answers and 300 slim ones

    expect(await getAverageLlmUserPerDay(NOW)).toBe(1);
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 5, slimModelLimit: 15 });
  });

  it.each([
    [3, 950], // the 50 left, shared by the 20 visitors to come
    [2, 990], // 10 left would make 1, but 2 is the minimum
    [0, 1000],
    [0, 1200],
  ])('should be %i large answers when the month has spent %i of its 1000', async (largeModelLimit, spent) => {
    await createLimiters(13);
    await createLimiters(1, { largeModelCount: spent });

    expect(await countAnswersOfMonth(NOW)).toStrictEqual({ large: spent, slim: 0 });
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit, slimModelLimit: 15 });
  });

  it('should be no large answer when the budget is spent, even if nobody new has come for 14 days', async () => {
    await createLimiters(1, { largeModelCount: 1000 });
    // the raw collection: Mongoose never changes createdAt
    await LlmLimiterModel.collection.updateOne({}, { $set: { createdAt: new Date(2026, 1, 20) } });

    expect(await getAverageLlmUserPerDay(NOW)).toBe(0);
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 0, slimModelLimit: 15 });
  });

  it('should be lower for the slim model too when the month has spent almost all of its 6000', async () => {
    await createLimiters(13);
    await createLimiters(1, { slimModelCount: 5800 });

    // the 200 left, shared by the 20 visitors to come
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 5, slimModelLimit: 10 });
  });

  it('should be at least 3 slim answers when the month has spent 5980 of its 6000', async () => {
    await createLimiters(13);
    await createLimiters(1, { slimModelCount: 5980 });

    // the 20 left would make 1 for each of the 20 visitors to come, but 3 is the minimum
    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 5, slimModelLimit: 3 });
  });

  it('should count the days left from the date given, not from the clock', async () => {
    await createLimiters(13);
    await createLimiters(1, { largeModelCount: 950 });
    vi.setSystemTime(new Date(2026, 2, 30, 12)); // 1 day before the end of the month, not 20

    expect(await getLlmUserLimit(NOW)).toStrictEqual({ largeModelLimit: 3, slimModelLimit: 15 });
  });

  it('should not count the answers of the month before when the visitor has not come back', async () => {
    await createLimiters(14);
    await LlmLimiterModel.collection.insertOne({ largeModelCount: 5000, updatedAt: new Date(2026, 1, 27) });

    expect(await countAnswersOfMonth(NOW)).toStrictEqual({ large: 0, slim: 0 });
  });
});

describe('the limiter of a conversation', () => {
  async function createConversation(ipAddress: string) {
    const user = await UserModel.create({});
    return ConversationModel.create({ ip: { address: ipAddress }, user: user._id });
  }

  it('should start with the limits of the day when the visitor is new', async () => {
    const conversation = await createConversation('10.41.0.1');

    const limiter = await findOrCreateLimiter(conversation);

    expect(limiter.toObject()).toMatchObject({
      ipAddress: '10.41.0.1',
      largeModelCount: 0,
      largeModelLimit: 5,
      slimModelCount: 0,
      slimModelLimit: 15,
    });
    expect(String(limiter.user)).toBe(String(conversation.user));
  });

  it('should be the same one for another user when they have the same IP', async () => {
    const first = await findOrCreateLimiter(await createConversation('10.41.0.2'));
    await incrementModelCount(first, MODEL_SIZE.LARGE);

    const second = await findOrCreateLimiter(await createConversation('10.41.0.2'));

    expect(String(second._id)).toBe(String(first._id));
    expect(second.largeModelCount).toBe(1);
  });

  it('should start again when its last use was the month before, more than 15 days ago', async () => {
    const conversation = await createConversation('10.41.0.3');
    await findOrCreateLimiter(conversation);
    // the raw collection: Mongoose would set updatedAt to now
    await LlmLimiterModel.collection.updateOne(
      { user: conversation.user },
      { $set: { largeModelCount: 5, largeModelLimit: 1, slimModelCount: 15, updatedAt: new Date(2026, 1, 20) } },
    );

    const limiter = await findOrCreateLimiter(conversation);

    expect(limiter.toObject()).toMatchObject({ largeModelCount: 0, largeModelLimit: 5, slimModelCount: 0 });
  });

  it('should keep its counts when its last use was the month before, but less than 15 days ago', async () => {
    const conversation = await createConversation('10.41.0.4');
    await findOrCreateLimiter(conversation);
    await LlmLimiterModel.collection.updateOne(
      { user: conversation.user },
      { $set: { largeModelCount: 5, updatedAt: new Date(2026, 1, 27) } },
    );

    const limiter = await findOrCreateLimiter(conversation);

    expect(limiter.largeModelCount).toBe(5);
  });
});
