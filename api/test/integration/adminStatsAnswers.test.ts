/** The questions, the answers and their cost in the dashboard of the admin. */
import { beforeAll, describe, expect, it } from 'vitest';

import { getStats } from '../../src/controllers/dbController/stats/index.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { MONDAY, SATURDAY, useEmptyDashboardOnMonday } from './helpers/dashboard.ts';
import { useTestDatabase } from './helpers/database.ts';

useTestDatabase();
useEmptyDashboardOnMonday();

beforeAll(async () => {
  // for the whole file: the settings that the API keeps in memory
  Object.assign(await getAllSettings(), {
    LLM_LARGE_MODEL_GLOBAL_LIMIT: 1000,
    LLM_SLIM_MODEL_GLOBAL_LIMIT: 6000,
    PRICE_INTENT_REQUEST: 0.5,
    PRICE_LLM_EMBEDDING_M_TOKEN: 1,
    PRICE_LLM_LARGE_MODEL_M_TOKEN: 16,
    PRICE_LLM_SLIM_MODEL_M_TOKEN: 4,
  });
});

describe('the dashboard', () => {
  it('should give how many answers each LLM can still write this month, for all the visitors', async () => {
    await LlmLimiterModel.collection.insertMany([
      { largeModelCount: 10, slimModelCount: 100, updatedAt: MONDAY },
      { largeModelCount: 20, slimModelCount: 200, updatedAt: SATURDAY },
      { largeModelCount: 500, slimModelCount: 500, updatedAt: new Date('2026-02-20T10:00:00.000Z') },
    ]);

    const stats = await getStats();

    expect(stats.llmAnswersLeft).toStrictEqual({ large: 970, slim: 5700 });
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

    const { failuresPerDay } = await getStats();

    expect(failuresPerDay.slice(-3)).toStrictEqual([
      { date: '2026-03-14', errors: 2, llmTimeouts: 1, quotaSpent: 1 },
      { date: '2026-03-15', errors: 0, llmTimeouts: 0, quotaSpent: 0 },
      { date: '2026-03-16', errors: 0, llmTimeouts: 0, quotaSpent: 0 },
    ]);
  });

  it('should count the questions of each day by id', async () => {
    await MessageModel.collection.insertMany([
      { createdAt: SATURDAY, questionId: 'Q_SKILLS' },
      { createdAt: SATURDAY, questionId: 'Q_SKILLS' },
      { createdAt: SATURDAY, questionId: 'Q_SUMMARY' },
      { createdAt: SATURDAY, questionId: null },
      { createdAt: MONDAY, questionId: 'Q_SUMMARY' },
      { createdAt: MONDAY },
    ]);

    const { questionIdsPerDay } = await getStats();

    expect(questionIdsPerDay.slice(-3)).toStrictEqual([
      { date: '2026-03-14', ids: { Q_SKILLS: 2, Q_SUMMARY: 1 } },
      { date: '2026-03-15' },
      { date: '2026-03-16', ids: { Q_SUMMARY: 1 } },
    ]);
  });

  it('should count the answers of each day by id', async () => {
    await MessageModel.collection.insertMany([
      { createdAt: SATURDAY, responseId: 'R_SKILLS' },
      { createdAt: SATURDAY, responseId: 'R_LLM' },
      { createdAt: SATURDAY, responseId: 'R_LLM' },
      { createdAt: SATURDAY, responseId: null },
      { createdAt: MONDAY, responseId: 'R_SKILLS' },
      { createdAt: MONDAY },
    ]);

    const { responseIdsPerDay } = await getStats();

    expect(responseIdsPerDay.slice(-3)).toStrictEqual([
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

    const { llmAnswersPerDay } = await getStats();

    expect(llmAnswersPerDay.slice(-3)).toStrictEqual([
      { date: '2026-03-14', fromCache: 2, large: 1, slim: 2 },
      { date: '2026-03-15', fromCache: 0, large: 0, slim: 0 },
      { date: '2026-03-16', fromCache: 0, large: 0, slim: 0 },
    ]);
  });

  it('should give how long the answers of each day took, in ms, without those that wait for an email to be sent', async () => {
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

    const { answerDurationsPerDay } = await getStats();

    expect(answerDurationsPerDay.slice(-3)).toStrictEqual([
      { date: '2026-03-14', max: 1000, min: 100, quartiles: [100, 200, 300] },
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
      // answered by the LLM while Dialogflow was down
      { createdAt: SATURDAY, modelSize: 'LARGE', tokens: { completion: 9_000_000 } },
      // a click on a button, which costs nothing
      { createdAt: new Date('2026-03-15T10:00:00Z'), userMessage: { content: { payload: 'skills' }, type: 'DEFAULT' } },
    ]);

    const { pricePerDay } = await getStats();

    const emptyDay = {
      embeddingTokens: 0,
      intentRequests: 0,
      largeCompletionTokens: 0,
      price: null,
      slimCompletionTokens: 0,
    };
    expect(pricePerDay.slice(-3)).toStrictEqual([
      {
        date: '2026-03-14',
        embeddingTokens: 2_000_000,
        intentRequests: 2,
        largeCompletionTokens: 9_500_000,
        price: 156, // in $: 2 for the embeddings, 152 for the large model, 1 for the slim one, 1 for the intents
        slimCompletionTokens: 250_000,
      },
      { ...emptyDay, date: '2026-03-15' },
      { ...emptyDay, date: '2026-03-16' },
    ]);
  });
});
