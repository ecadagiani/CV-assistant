/**
 * The LLM fallback over a real socket: the semantic cache, the per-user quota, the history sent
 * to the LLM, and the errors of the stream. The vector store is the deterministic fake of
 * test/helpers/fakeVectorStore.ts: the same question gives the same embedding.
 */
import { describe, expect, it, vi } from 'vitest';

import { PAYLOADS } from '#resources/constants/payloads.ts';
import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Visitor } from '../helpers/chatClient.ts';

import { MODEL_SIZE, RESPONSE_TYPE } from '../../src/constants.ts';
import { DFdetectIntent } from '../../src/controllers/nluController/index.ts';
import LlmLimiter from '../../src/models/llmLimiter/index.ts';
import Message from '../../src/models/message/index.ts';
import SemanticCache from '../../src/models/semanticCache/index.ts';
import { askLlm, askLlmTurns } from '../helpers/askLlm.ts';
import {
  ask,
  connectVisitor,
  contentOf,
  EVENT_TIMEOUT_MS,
  eventsAfter,
  scriptFallbackIntent,
  scriptIntent,
  useChatServer,
} from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { lastLlmRequest, streamChat } from '../helpers/fakeChatProvider.ts';

useTestDatabase();
useChatServer();

function savedMessage(visitor: Visitor, text: string) {
  return Message.findOne({ conversation: visitor.conversationId, 'userMessage.content.text': text }).lean();
}

/** Creates the cache entry of a question through a first visitor, usable or not. */
async function seedCacheEntry(question: string, { usable = false } = {}): Promise<void> {
  await askLlm(await connectVisitor(), question, ['Robin ', 'loves them.']);
  if (usable) await SemanticCache.updateOne({ question }, { isVerified: true, shouldUseCache: true });
  streamChat.mockClear();
}

describe('semantic cache', () => {
  it('creates an unverified cache entry for a new question', async () => {
    const question = 'Does Robin like fictional mountains?';
    const visitor = await connectVisitor();

    await askLlm(visitor, question, ['Robin ', 'loves them.']);

    const cache = await SemanticCache.findOne({ question }).lean();
    expect(cache).toMatchObject({
      isVerified: false,
      model: 'openai:gpt-6.2-sol',
      modelSize: MODEL_SIZE.LARGE,
      responses: [{ language: 'en', response: 'Robin loves them.' }],
      shouldUseCache: false,
    });
    expect(await savedMessage(visitor, question)).toMatchObject({
      generated: true,
      semanticCache: cache?._id,
      semanticCacheCreated: true,
    });
  });

  it('asks the LLM again while the cache entry is not marked usable, and records the query', async () => {
    const question = 'Which jazz quartet would Robin pick?';
    await seedCacheEntry(question);
    const visitor = await connectVisitor();

    await askLlm(visitor, question, ['Robin ', 'still loves them.']);

    const cache = await SemanticCache.findOne({ question }).lean();
    expect(streamChat).toHaveBeenCalledOnce();
    // not usable: the cached answer is kept, the new one is not stored
    expect(cache?.responses).toMatchObject([{ language: 'en', response: 'Robin loves them.' }]);
    expect(await savedMessage(visitor, question)).toMatchObject({
      generated: true,
      semanticCache: cache?._id,
      semanticCacheCreated: false,
    });
    // Characterization: the same question asked again is not added to the queries
    expect(cache?.queries).toHaveLength(1);
  });

  it('answers from the cache, without calling the LLM, once the entry is usable', async () => {
    const question = 'Buy xylophones by kayak?';
    await seedCacheEntry(question, { usable: true });
    const visitor = await connectVisitor();
    scriptFallbackIntent();

    const answer = await ask(visitor, { text: question });

    expect(streamChat).not.toHaveBeenCalled();
    expect(answer.responses).toMatchObject([
      { content: { isVerified: true, text: 'Robin loves them.' }, type: RESPONSE_TYPE.LLM_RESPONSE },
    ]);
    // nothing streamed: the client reads it as an answer of its own
    expect(answer).not.toHaveProperty('completesResponseId');
    expect(await savedMessage(visitor, question)).toMatchObject({
      generated: false,
      responseId: RESPONSE_ID.R_LLM,
      semanticCacheCreated: false,
      tokens: { completion: 0, embedding: 4 },
    });
  });

  it('asks the LLM when the usable entry has no answer in the language of the question, then stores it', async () => {
    const question = 'Who owns zebu?';
    await seedCacheEntry(question, { usable: true });
    const visitor = await connectVisitor({ language: 'fr' });

    await askLlm(visitor, question, ['Robin ', 'les adore.']);

    const cache = await SemanticCache.findOne({ question }).lean();
    expect(cache?.responses).toMatchObject([
      { language: 'en', response: 'Robin loves them.' },
      { language: 'fr', response: 'Robin les adore.' },
    ]);
  });

  it('sanitizes the HTML of the answer before saving it', async () => {
    const visitor = await connectVisitor();
    const text = 'Can Robin write some HTML for me?';

    await askLlm(visitor, text, ['<b>Sure</b>', '<script>alert(1)</script>']);

    const saved = await savedMessage(visitor, text);
    expect(saved?.responses[0]?.content).toStrictEqual({ isVerified: false, text: '<b>Sure</b>' });
  });
});

describe('LLM quota', () => {
  it('uses the slim model once the large model quota is spent', async () => {
    const visitor = await connectVisitor();
    await LlmLimiter.create({
      ipAddress: '10.20.0.99',
      largeModelCount: 5,
      largeModelLimit: 5,
      slimModelLimit: 15,
      user: visitor.userId,
    });

    await askLlm(visitor, 'Which slim model answers me?', ['The slim one.']);

    expect(await SemanticCache.findOne({ question: 'Which slim model answers me?' }).lean()).toMatchObject({
      model: 'openai:gpt-6-luna',
      modelSize: MODEL_SIZE.SLIM,
    });
    const limiter = await LlmLimiter.findOne({ user: visitor.userId }).lean();
    expect(limiter).toMatchObject({ largeModelCount: 5, slimModelCount: 1 });
  });

  it('answers with the quota text, the contact and the menu buttons once both quotas are spent', async () => {
    const visitor = await connectVisitor();
    await LlmLimiter.create({
      ipAddress: '10.20.0.98',
      largeModelCount: 5,
      largeModelLimit: 5,
      slimModelCount: 15,
      slimModelLimit: 15,
      user: visitor.userId,
    });
    scriptFallbackIntent();

    const answer = await ask(visitor, { text: 'Can you still answer me?' });

    expect(streamChat).not.toHaveBeenCalled();
    expect(answer.responses.map(contentOf)).toStrictEqual(['The limit of open questions is reached.']);
    expect(answer.buttons?.slice(0, 2).map((button) => button.payload)).toStrictEqual([
      PAYLOADS.CONTACT_SIMPLE,
      PAYLOADS.ALL_POSSIBILITIES,
    ]);
    expect(await savedMessage(visitor, 'Can you still answer me?')).toMatchObject({
      responseId: RESPONSE_ID.R_LLM_QUOTA,
    });
  });
});

describe('history and errors', () => {
  it('sends the previous messages of the conversation to the LLM', async () => {
    const visitor = await connectVisitor();
    scriptIntent('question.hobbies');
    await ask(visitor, { text: 'What are your hobbies?' });

    await askLlm(visitor, 'And on weekends?', ['Hiking too.']);

    expect(lastLlmRequest().messages).toStrictEqual([
      { content: 'What are your hobbies?', role: 'user' },
      { content: 'Robin enjoys fictional hiking.', role: 'assistant' },
      { content: 'And on weekends?', role: 'user' },
    ]);
  });

  it('answers with the error response when the LLM wrote nothing, and saves it', async () => {
    const visitor = await connectVisitor();
    const question = 'Can Robin stay silent?';

    // the closing request writes nothing either
    const { answer, saved } = await askLlmTurns(visitor, question, [{}, {}]);

    expect(answer.responses.map(contentOf)).toStrictEqual(['An error occurred.']);
    expect(saved.toObject()).toMatchObject({
      error: { message: 'The LLM answered without text' },
      responseId: RESPONSE_ID.R_ERROR,
    });
    expect(await SemanticCache.findOne({ question })).toBeNull();
    expect(await LlmLimiter.findOne({ user: visitor.userId }).lean()).toMatchObject({ largeModelCount: 1 });
  });

  it('sends the error response below the text already shown when the stream fails midway', async () => {
    const visitor = await connectVisitor();
    scriptFallbackIntent();
    streamChat.mockImplementation(async function* failingStream() {
      yield { text: 'Robin ', type: 'text' };
      yield { text: 'was ', type: 'text' };
      await Promise.resolve();
      throw new Error('connection reset');
    });

    const answers = eventsAfter(visitor, 2);
    await ask(visitor, { text: 'Tell me a long story about Robin' });

    const [llmAnswer, errorAnswer] = await answers;
    expect(llmAnswer?.responses[0]?.type).toBe(RESPONSE_TYPE.LLM_RESPONSE);
    expect(contentOf(errorAnswer?.responses[0])).toBe('An error occurred.');
    expect(errorAnswer?.responses[0]?.id).not.toBe(llmAnswer?.responses[0]?.id);
    await expect
      .poll(async () => (await savedMessage(visitor, 'Tell me a long story about Robin'))?.responseId, {
        timeout: EVENT_TIMEOUT_MS,
      })
      .toBe(RESPONSE_ID.R_ERROR);
  });

  it('answers with the error response when Dialogflow fails', async () => {
    const visitor = await connectVisitor();
    vi.mocked(DFdetectIntent).mockRejectedValueOnce(new Error('DEADLINE_EXCEEDED'));

    const answer = await ask(visitor, { text: 'Is Dialogflow up?' });

    expect(answer.responses.map(contentOf)).toStrictEqual(['An error occurred.']);
    // the error middleware sends the response, then saves the message
    await expect
      .poll(async () => (await savedMessage(visitor, 'Is Dialogflow up?'))?.error, { timeout: EVENT_TIMEOUT_MS })
      .toMatchObject({ message: 'DEADLINE_EXCEEDED' });
    expect((await savedMessage(visitor, 'Is Dialogflow up?'))?.responseId).toBe(RESPONSE_ID.R_ERROR);
  });
});
