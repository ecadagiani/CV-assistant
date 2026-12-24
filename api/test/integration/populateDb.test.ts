/**
 * The seed of the dev database (scripts/populateDb/): it writes its documents without the chat, so nothing else tells
 * when they no longer fit the models.
 */
import _ from 'lodash';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { createRandomChat } from '../../scripts/populateDb/chat.ts';
import { MODEL_SIZE } from '../../src/constants.ts';
import { getEmbedding } from '../../src/controllers/llmController/embedding.ts';
import { getChatProvider } from '../../src/controllers/llmController/providers/index.ts';
import { detectDialogflowIntent } from '../../src/controllers/nluController.ts';
import { getRedisClient } from '../../src/infra/redis/client.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { useTestDatabase } from './helpers/database.ts';

const SEED_DATE = new Date('2026-06-10T10:00:00Z');
const PREPARED_COUNT = 6;
const LLM_COUNT = 20; // the default quota of a visitor: 5 answers of the large model, 15 of the slim one

useTestDatabase();

beforeEach(async () => {
  await Promise.all([
    ConversationModel.deleteMany({}),
    LlmLimiterModel.deleteMany({}),
    MessageModel.deleteMany({}),
    SemanticCacheModel.deleteMany({}),
  ]);
  vi.spyOn(_, 'random').mockImplementation((_min?: unknown, max?: unknown) => Number(max)); // the longest chat
  await createRandomChat(SEED_DATE);
});

describe('createRandomChat', () => {
  it('stores a whole chat, each message with its answer and its buttons in both languages', async () => {
    const messages = await MessageModel.find().lean();
    const [conversation] = await ConversationModel.find().lean();

    expect(messages).toHaveLength(1 + PREPARED_COUNT + LLM_COUNT);
    expect(conversation?.messages).toHaveLength(messages.length);

    for (const { buttons, responses } of messages) {
      expect(responses).not.toHaveLength(0);
      expect(buttons).toHaveLength(3);

      for (const { text } of buttons) {
        expect(text?.en).toMatch(/\S/);
        expect(text?.fr).toMatch(/\S/);
      }
    }
  });

  it('stores each LLM answer in a semantic cache, with the size of its model', async () => {
    const messages = await MessageModel.find({ responseId: RESPONSE_ID.R_LLM }).lean();
    const caches = await SemanticCacheModel.find().lean();

    expect(_.countBy(messages, 'modelSize')).toStrictEqual({ [MODEL_SIZE.LARGE]: 5, [MODEL_SIZE.SLIM]: 15 });
    expect(caches).toHaveLength(LLM_COUNT);

    for (const { language, model, modelSize, semanticCache } of messages) {
      expect(caches.find(({ _id }) => _id.equals(semanticCache))).toMatchObject({
        model,
        modelSize,
        question: 'Random user question',
        responses: [{ language, response: 'llm response' }],
      });
    }
  });

  it('counts the LLM answers in the month of the chat, not in the current one', async () => {
    const [limiter] = await LlmLimiterModel.find().lean();

    expect(limiter).toMatchObject({ largeModelCount: 5, slimModelCount: 15 });
    expect(limiter?.createdAt.toISOString()).toMatch(/^2026-06-10/);
    expect(limiter?.updatedAt.toISOString()).toMatch(/^2026-06-10/);
  });

  it('dates the welcome from the start of the chat, not from the day of the seed', async () => {
    const welcome = await MessageModel.findOne({ responseId: RESPONSE_ID.R_FIRST_WELCOME }).lean();

    expect(welcome).toMatchObject({
      createdAt: new Date('2026-06-10T10:00:00.000Z'),
      receivedAt: new Date('2026-06-10T10:00:00.000Z'),
      repliedAt: new Date('2026-06-10T10:00:00.020Z'),
    });
  });

  it('stores as many LLM answers once the seeds before it have spent the budget of the month', async () => {
    await LlmLimiterModel.updateMany({}, { largeModelCount: 1_000_000, slimModelCount: 1_000_000 });

    await createRandomChat(SEED_DATE);

    expect(await MessageModel.countDocuments({ responseId: RESPONSE_ID.R_LLM })).toBe(40);
  });

  it('calls no outside service', () => {
    expect(detectDialogflowIntent).not.toHaveBeenCalled();
    expect(getChatProvider).not.toHaveBeenCalled();
    expect(getEmbedding).not.toHaveBeenCalled();
    expect(getRedisClient).not.toHaveBeenCalled();
  });
});
