/**
 * The tools of the LLM over a real socket: the provider is scripted to call them (test/integration/helpers/fakeChatProvider.ts).
 * LLM_KNOWLEDGE_MAX_DISTANCE is set so that a text finds only the knowledge it repeats, and a question of z letters none.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { populateKnowledgeBase } from '../../src/controllers/llmController/knowledge.ts';
import { KnowledgeModel } from '../../src/models/knowledge.ts';
import { LlmLimiterModel } from '../../src/models/llmLimiter.ts';
import { MessageModel } from '../../src/models/message/index.ts';
import { askLlm } from './helpers/askLlm.ts';
import {
  ask,
  collectStream,
  connectVisitor,
  EVENT_TIMEOUT_MS,
  scriptFallbackIntent,
  useChatServer,
} from './helpers/chatClient.ts';
import { useTestDatabase } from './helpers/database.ts';
import { lastLlmRequest, scriptLlmTurns, streamChat } from './helpers/fakeChatProvider.ts';
import { withSetting } from './helpers/liveSettings.ts';

useTestDatabase();
useChatServer();

const HOBBIES = 'Robin Example enjoys fictional hiking and board games.';
const SEARCH = { calls: [{ input: { query: HOBBIES }, name: 'search_knowledge' }] };

async function hobbiesId(): Promise<string> {
  return String((await KnowledgeModel.findOne({ key: 'hobbies' }))?._id);
}

describe('search_knowledge', () => {
  beforeEach(async () => {
    await populateKnowledgeBase([{ key: 'hobbies', text: HOBBIES }]);
  });

  it('answers with what the LLM searched for, saves it, and hands it over to the next answer', async () => {
    await withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
      const visitor = await connectVisitor();
      const question = 'zzz zzzz';
      scriptFallbackIntent();
      scriptLlmTurns([SEARCH, { texts: ['Robin ', 'hikes.'] }], 10);

      const [stream] = await Promise.all([collectStream(visitor.socket), ask(visitor, { text: question })]);

      expect(stream.at(-1)?.content).toBe('Robin hikes.');
      const request = lastLlmRequest();
      expect(request.system).not.toContain(HOBBIES);
      expect(request.rounds).toStrictEqual([
        { results: [{ callId: 'call-0', text: HOBBIES }], turn: 'a turn with calls' },
      ]);
      expect(request.withheldTools).toContain('search_knowledge');

      await vi.waitFor(
        async () => {
          const saved = await MessageModel.findOne({ 'userMessage.content.text': question }).lean();
          expect(saved?.responses[0]?.content).toStrictEqual({ isVerified: false, text: 'Robin hikes.' });
          expect(saved?.toolCalls).toStrictEqual([{ input: { query: HOBBIES }, name: 'search_knowledge' }]);
          expect(saved?.knowledges.map(String)).toStrictEqual([await hobbiesId()]);
          // two requests of 10 tokens; the fake embedding counts the words, here of the question and of the search
          expect(saved?.tokens).toStrictEqual({ completion: 20, embedding: 2 + 8 });
        },
        { timeout: EVENT_TIMEOUT_MS },
      );
      // one answer, whatever the number of requests
      expect(await LlmLimiterModel.findOne({ user: visitor.userId }).lean()).toMatchObject({ largeModelCount: 1 });

      await askLlm(visitor, 'zzzz zzz');
      expect(lastLlmRequest().system).toContain(HOBBIES);
    });
  });

  it('answers when the LLM calls the tool with an input it may not have, and saves no call', async () => {
    const visitor = await connectVisitor();
    const question = 'Does Robin accept invented inputs?';
    scriptFallbackIntent();
    scriptLlmTurns([{ calls: [{ input: { $where: '1' }, name: 'search_knowledge' }] }, { texts: ['No.'] }], 10);

    await Promise.all([collectStream(visitor.socket), ask(visitor, { text: question })]);

    await vi.waitFor(
      async () => {
        const saved = await MessageModel.findOne({ 'userMessage.content.text': question }).lean();
        expect(saved?.responses[0]?.content).toStrictEqual({ isVerified: false, text: 'No.' });
        expect(saved?.toolCalls).toStrictEqual([]);
      },
      { timeout: EVENT_TIMEOUT_MS },
    );
  });

  it('counts the tool calls in LLM_TIMEOUT, the wait for the first text', async () => {
    const visitor = await connectVisitor();
    scriptFallbackIntent();
    scriptLlmTurns([SEARCH], 10);
    streamChat.mockImplementationOnce(async function* silent() {
      await new Promise<never>(() => undefined);
      yield { text: 'Too late.', type: 'text' };
    });

    await withSetting('LLM_TIMEOUT', 200, () => ask(visitor, { text: 'Is Robin slow after a search?' }));

    expect(streamChat).toHaveBeenCalledTimes(2);
    await vi.waitFor(
      async () => {
        const saved = await MessageModel.findOne({ 'userMessage.content.text': 'Is Robin slow after a search?' });
        expect(saved?.responseId).toBe(RESPONSE_ID.R_LLM_TIMEOUT);
      },
      { timeout: EVENT_TIMEOUT_MS },
    );
    expect(await LlmLimiterModel.findOne({ largeModelCount: { $gt: 0 }, user: visitor.userId })).toBeNull();
  });
});
