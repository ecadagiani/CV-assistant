/**
 * The chats that scripts/populateDb/ writes in a dev database. It does without the chat of the API: only these tests tell
 * when its documents no longer fit the models.
 */
import _ from 'lodash';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createRandomChat } from '../../scripts/populateDb/chat.ts';
import { getEmbedding } from '../../src/controllers/llmController/embedding.ts';
import { getChatProvider } from '../../src/controllers/llmController/providers/index.ts';
import { detectDialogflowIntent } from '../../src/controllers/nluController.ts';
import { getRedisClient } from '../../src/infra/redis/client.ts';
import { ConversationModel } from '../../src/models/conversation.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { SemanticCacheModel } from '../../src/models/semanticCache.ts';
import { useTestDatabase } from './helpers/database.ts';
import { changeSetting } from './helpers/settings.ts';

const DATE = new Date('2026-06-10T10:00:00Z');

useTestDatabase();

beforeEach(async () => {
  await ConversationModel.deleteMany({});
  await LlmLimiterModel.deleteMany({});
  await MessageModel.deleteMany({});
  await SemanticCacheModel.deleteMany({});
  await changeSetting('LLM_LARGE_MODEL_USER_LIMIT', 2);
  await changeSetting('LLM_SLIM_MODEL_USER_LIMIT', 3);
  vi.spyOn(_, 'random').mockImplementation((_min?: unknown, max?: unknown) => Number(max)); // the longest chat
  await createRandomChat(DATE);
});

describe('a random chat', () => {
  it('should have answers, and buttons in both languages, in each of its messages', async () => {
    const messages = await MessageModel.find().lean();
    const [conversation] = await ConversationModel.find().lean();

    // the welcome, 6 prepared answers, and the 5 answers of the LLM that a visitor can get
    expect(messages).toHaveLength(12);
    expect(conversation?.messages).toHaveLength(12);
    for (const { buttons, responses } of messages) {
      expect(responses).not.toHaveLength(0);
      expect(buttons).toHaveLength(3);
      for (const { text } of buttons) {
        expect(text?.en).toMatch(/\S/);
        expect(text?.fr).toMatch(/\S/);
      }
    }
  });

  it('should have each answer of the LLM in the semantic cache, with the size of its model', async () => {
    const messages = await MessageModel.find({ responseId: 'R_LLM' }).lean();
    const caches = await SemanticCacheModel.find().lean();

    expect(_.countBy(messages, 'modelSize')).toStrictEqual({ LARGE: 2, SLIM: 3 });
    expect(caches).toHaveLength(5);
    for (const { language, model, modelSize, semanticCache } of messages) {
      expect(caches.find(({ _id }) => _id.equals(semanticCache))).toMatchObject({
        model,
        modelSize,
        question: 'Random user question',
        responses: [{ language, response: 'llm response' }],
      });
    }
  });

  it('should count its LLM answers in its own month, not in the current one', async () => {
    const [limiter] = await LlmLimiterModel.find().lean();

    expect(limiter).toMatchObject({ largeModelCount: 2, slimModelCount: 3 });
    expect(limiter?.createdAt.toISOString()).toMatch(/^2026-06-10/);
    expect(limiter?.updatedAt.toISOString()).toMatch(/^2026-06-10/);
  });

  it('should welcome the visitor on its own date, not on the day of the script', async () => {
    const welcome = await MessageModel.findOne({ responseId: 'R_FIRST_WELCOME' }).lean();

    expect(welcome).toMatchObject({
      createdAt: new Date('2026-06-10T10:00:00.000Z'),
      receivedAt: new Date('2026-06-10T10:00:00.000Z'),
      repliedAt: new Date('2026-06-10T10:00:00.020Z'),
    });
  });

  it('should have as many LLM answers when the chats before it spent the budget of the month', async () => {
    await LlmLimiterModel.updateMany({}, { largeModelCount: 1_000_000, slimModelCount: 1_000_000 });

    await createRandomChat(DATE);

    expect(await MessageModel.countDocuments({ responseId: 'R_LLM' })).toBe(5 + 5);
  });

  it('should be written without any outside service', () => {
    expect(detectDialogflowIntent).not.toHaveBeenCalled();
    expect(getChatProvider).not.toHaveBeenCalled();
    expect(getEmbedding).not.toHaveBeenCalled();
    expect(getRedisClient).not.toHaveBeenCalled();
  });
});
