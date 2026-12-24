/**
 * The questions and the answers of the dashboard (src/controllers/dbController/stats), over documents that each test
 * inserts on a Saturday and a Monday: the Sunday between them shows what a day without activity gives.
 */
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { getStats } from '../../src/controllers/dbController/stats/index.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();

const SATURDAY = new Date('2026-03-14T10:00:00.000Z');
const MONDAY = new Date('2026-03-16T10:00:00.000Z');

beforeAll(async () => {
  vi.useFakeTimers({ now: new Date('2026-03-16T12:00:00.000Z'), toFake: ['Date'] });
  // the live settings, read by this test file alone
  Object.assign(await getAllSettings(), {
    LLM_LARGE_MODEL_GLOBAL_LIMIT: 1000,
    LLM_SLIM_MODEL_GLOBAL_LIMIT: 6000,
    PRICE_INTENT_REQUEST: 0.5,
    PRICE_LLM_EMBEDDING_M_TOKEN: 1,
    PRICE_LLM_LARGE_MODEL_M_TOKEN: 16,
    PRICE_LLM_SLIM_MODEL_M_TOKEN: 4,
  });
});

beforeEach(async () => {
  await LlmLimiterModel.collection.deleteMany();
  await MessageModel.collection.deleteMany();
});

describe('getStats', () => {
  it('should give the generations left this month under the global limits', async () => {
    await LlmLimiterModel.collection.insertMany([
      { largeModelCount: 10, slimModelCount: 100, updatedAt: MONDAY },
      { largeModelCount: 20, slimModelCount: 200, updatedAt: SATURDAY },
      { largeModelCount: 500, slimModelCount: 500, updatedAt: new Date('2026-02-20T10:00:00.000Z') },
    ]);

    const stats = await getStats();

    expect(stats).toMatchObject({ nbLlmLargeGenerationRemaining: 970, nbLlmSlimGenerationRemaining: 5700 });
  });

  it('should count the failed answers of each day by kind', async () => {
    await MessageModel.collection.insertMany([
      { createdAt: SATURDAY, responseId: 'R_ERROR' },
      { createdAt: SATURDAY, responseId: 'R_ERROR' },
      { createdAt: SATURDAY, responseId: 'R_LLM_TIMEOUT' },
      { createdAt: SATURDAY, responseId: 'R_LLM_QUOTA' },
      { createdAt: SATURDAY, responseId: 'R_LLM' },
      { createdAt: MONDAY, responseId: 'R_LLM' },
    ]);

    const { nbFallbackNErrorPerDayEvolution } = await getStats();

    expect(nbFallbackNErrorPerDayEvolution.slice(-3)).toStrictEqual([
      { date: '2026-03-14', isError: 2, isFallback: 1, isLlmTimeout: 1 },
      { date: '2026-03-15', isError: 0, isFallback: 0, isLlmTimeout: 0 },
      { date: '2026-03-16', isError: 0, isFallback: 0, isLlmTimeout: 0 },
    ]);
  });

  it('should count each question id of each day', async () => {
    await MessageModel.collection.insertMany([
      { createdAt: SATURDAY, questionId: 'Q_SKILLS' },
      { createdAt: SATURDAY, questionId: 'Q_SKILLS' },
      { createdAt: SATURDAY, questionId: 'Q_SUMMARY' },
      { createdAt: SATURDAY, questionId: null },
      { createdAt: MONDAY, questionId: 'Q_SUMMARY' },
      { createdAt: MONDAY },
    ]);

    const { nbQuestionIdPerDayEvolution } = await getStats();

    expect(nbQuestionIdPerDayEvolution.slice(-3)).toStrictEqual([
      { date: '2026-03-14', ids: { Q_SKILLS: 2, Q_SUMMARY: 1 } },
      { date: '2026-03-15' },
      { date: '2026-03-16', ids: { Q_SUMMARY: 1 } },
    ]);
  });

  it('should count each response id of each day', async () => {
    await MessageModel.collection.insertMany([
      { createdAt: SATURDAY, responseId: 'R_SKILLS' },
      { createdAt: SATURDAY, responseId: 'R_LLM' },
      { createdAt: SATURDAY, responseId: 'R_LLM' },
      { createdAt: SATURDAY, responseId: null },
      { createdAt: MONDAY, responseId: 'R_SKILLS' },
      { createdAt: MONDAY },
    ]);

    const { nbResponseIdPerDayEvolution } = await getStats();

    expect(nbResponseIdPerDayEvolution.slice(-3)).toStrictEqual([
      { date: '2026-03-14', ids: { R_LLM: 2, R_SKILLS: 1 } },
      { date: '2026-03-15' },
      { date: '2026-03-16', ids: { R_SKILLS: 1 } },
    ]);
  });

  it('should count the LLM answers of each day by model size, with those that came from the cache', async () => {
    await MessageModel.collection.insertMany([
      { createdAt: SATURDAY, generated: true, modelSize: 'LARGE', responseId: 'R_LLM' },
      { createdAt: SATURDAY, generated: true, modelSize: 'SLIM', responseId: 'R_LLM' },
      { createdAt: SATURDAY, generated: false, modelSize: 'SLIM', responseId: 'R_LLM' },
      { createdAt: SATURDAY, generated: false, modelSize: null, responseId: 'R_LLM' },
      { createdAt: SATURDAY, generated: true, modelSize: 'LARGE', responseId: 'R_ERROR' },
    ]);

    const { nbLlmResponsePerDayEvolution } = await getStats();

    expect(nbLlmResponsePerDayEvolution?.slice(-3)).toStrictEqual([
      { date: '2026-03-14', isCached: 2, isLargeGenerated: 1, isSlimGenerated: 2 },
      { date: '2026-03-15', isCached: 0, isLargeGenerated: 0, isSlimGenerated: 0 },
      { date: '2026-03-16', isCached: 0, isLargeGenerated: 0, isSlimGenerated: 0 },
    ]);
  });

  it('should give how long the answers of each day took, in ms, but not the emails of the contact form', async () => {
    await MessageModel.collection.insertMany([
      { createdAt: SATURDAY, receivedAt: SATURDAY, repliedAt: new Date('2026-03-14T10:00:00.100Z') },
      { createdAt: SATURDAY, receivedAt: SATURDAY, repliedAt: new Date('2026-03-14T10:00:00.200Z') },
      { createdAt: SATURDAY, receivedAt: SATURDAY, repliedAt: new Date('2026-03-14T10:00:00.300Z') },
      { createdAt: SATURDAY, receivedAt: SATURDAY, repliedAt: new Date('2026-03-14T10:00:01.000Z') },
      {
        createdAt: SATURDAY,
        receivedAt: SATURDAY,
        repliedAt: new Date('2026-03-14T10:00:09.000Z'),
        responseId: 'R_SEND_CONTACT_SIMPLE',
      },
    ]);

    const { messageProcessDurationPerDayEvolution } = await getStats();

    expect(messageProcessDurationPerDayEvolution?.slice(-3)).toStrictEqual([
      {
        date: '2026-03-14',
        processDurationAvg: 400,
        processDurationMax: 1000,
        processDurationMin: 100,
        processDurationPercentile: [100, 200, 300],
      },
      { date: '2026-03-15' },
      { date: '2026-03-16' },
    ]);
  });

  it('should give the tokens, the intent requests and the price of each day', async () => {
    await MessageModel.collection.insertMany([
      { createdAt: SATURDAY, intent: { displayName: 'skills' } },
      {
        createdAt: SATURDAY,
        intent: { displayName: 'fallback' },
        modelSize: 'LARGE',
        tokens: { completion: 500_000, embedding: 2_000_000 },
      },
      { createdAt: SATURDAY, intent: { displayName: null }, modelSize: 'SLIM', tokens: { completion: 250_000 } },
      { createdAt: SATURDAY, modelSize: 'LARGE', tokens: { completion: 9_000_000 } },
    ]);

    const { pricePerDayEvolution } = await getStats();

    expect(pricePerDayEvolution?.slice(-2)).toStrictEqual([
      {
        date: '2026-03-15',
        embeddingTokens: 0,
        largeCompletionTokens: 0,
        nbIntentRequest: 0,
        price: null,
        slimCompletionTokens: 0,
      },
      {
        date: '2026-03-16',
        embeddingTokens: 0,
        largeCompletionTokens: 0,
        nbIntentRequest: 0,
        price: null,
        slimCompletionTokens: 0,
      },
    ]);
    expect(pricePerDayEvolution?.at(-3)).toStrictEqual({
      date: '2026-03-14',
      embeddingTokens: 2_000_000,
      largeCompletionTokens: 500_000,
      nbIntentRequest: 2,
      // in $: 2 for the embeddings, 8 for the large model, 1 for the slim one, 1 for the intents
      price: 12,
      slimCompletionTokens: 250_000,
    });
  });
});
