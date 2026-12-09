import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

/**
 * The LLM fallback over a real socket: the semantic cache, the per-user quota, the history sent
 * to the LLM, and the errors of the stream. The vector store is the deterministic fake of
 * test/helpers/fakeVectorStore.ts: the same question gives the same embedding.
 */
import { describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { Visitor } from '../helpers/chatClient.ts';

import { MODEL_SIZE, RESPONSE_TYPE } from '../../src/constants.ts';
import { streamLlmResponse } from '../../src/controllers/llmController/index.ts';
import { DFdetectIntent } from '../../src/controllers/nluController/index.ts';
import LlmLimiter from '../../src/models/llmLimiter/index.ts';
import Message from '../../src/models/message/index.ts';
import SemanticCache from '../../src/models/semanticCache/index.ts';
import {
  ask,
  collectStream,
  connectVisitor,
  contentOf,
  EVENT_TIMEOUT_MS,
  scriptFallbackIntent,
  scriptIntent,
  scriptLlmStream,
  useChatServer,
} from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';

useTestDatabase();
useChatServer();

/** Asks a question that Dialogflow does not know, and waits for the end of the LLM stream. */
async function askLlm(visitor: Visitor, text: string, chunks: string[]): Promise<void> {
  scriptFallbackIntent();
  scriptLlmStream(chunks, 10);
  await Promise.all([collectStream(visitor.socket), ask(visitor, { text })]);
  await vi.waitFor(
    async () => {
      const saved = await Message.findOne({ conversation: visitor.conversationId, 'userMessage.content.text': text });
      expect(saved?.semanticCache).toBeDefined();
    },
    { timeout: EVENT_TIMEOUT_MS },
  );
}

function savedMessage(visitor: Visitor, text: string) {
  return Message.findOne({ conversation: visitor.conversationId, 'userMessage.content.text': text }).lean();
}

/** Creates the cache entry of a question through a first visitor, usable or not. */
async function seedCacheEntry(question: string, { usable = false } = {}): Promise<void> {
  await askLlm(await connectVisitor(), question, ['Robin ', 'loves them.']);
  if (usable) await SemanticCache.updateOne({ question }, { isVerified: true, shouldUseCache: true });
  vi.mocked(streamLlmResponse).mockClear();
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
    expect(vi.mocked(streamLlmResponse)).toHaveBeenCalledOnce();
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

    expect(vi.mocked(streamLlmResponse)).not.toHaveBeenCalled();
    expect(answer.responses).toMatchObject([
      { content: { isVerified: true, text: 'Robin loves them.' }, type: RESPONSE_TYPE.LLM_RESPONSE },
    ]);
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

  it('answers with the fallback text once both quotas are spent', async () => {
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

    expect(vi.mocked(streamLlmResponse)).not.toHaveBeenCalled();
    expect(answer.responses.map(contentOf)).toStrictEqual(['I did not understand.']);
    expect(await savedMessage(visitor, 'Can you still answer me?')).toMatchObject({
      responseId: RESPONSE_ID.R_FALLBACK,
    });
  });
});

describe('history and errors', () => {
  it('sends the previous messages of the conversation to the LLM', async () => {
    const visitor = await connectVisitor();
    scriptIntent('question.hobbies');
    await ask(visitor, { text: 'What are your hobbies?' });

    await askLlm(visitor, 'And on weekends?', ['Hiking too.']);

    const [, question, , previousMessages] = vi.mocked(streamLlmResponse).mock.calls[0] ?? [];
    expect(question).toBe('And on weekends?');
    expect(previousMessages).toStrictEqual([
      { assistant: 'Robin enjoys fictional hiking.', user: 'What are your hobbies?' },
    ]);
  });

  it('sends the error response after the LLM answer when the stream fails midway', async () => {
    const visitor = await connectVisitor();
    scriptFallbackIntent();
    vi.mocked(streamLlmResponse).mockImplementation(async function* failingStream() {
      yield { isDone: false, isStreamDone: false, response: 'Robin ' };
      await Promise.resolve();
      throw new Error('connection reset');
    });

    const answers = eventsAfter(visitor, 2);
    await ask(visitor, { text: 'Tell me a long story about Robin' });

    const [llmAnswer, errorAnswer] = await answers;
    expect(llmAnswer?.responses[0]?.type).toBe(RESPONSE_TYPE.LLM_RESPONSE);
    expect(contentOf(errorAnswer?.responses[0])).toBe('An error occurred.');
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

/** Collects the next `count` send_responses events of the visitor, with one listener so that none is missed. */
function eventsAfter(visitor: Visitor, count: number): Promise<ServerResponses[]> {
  return new Promise((resolve) => {
    const events: ServerResponses[] = [];
    const onEvent = (event: ServerResponses): void => {
      events.push(event);
      if (events.length < count) return;
      visitor.socket.off('send_responses', onEvent);
      resolve(events);
    };
    visitor.socket.on('send_responses', onEvent);
  });
}
