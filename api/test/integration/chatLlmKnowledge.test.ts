/**
 * The knowledges put in the prompt of the LLM fallback, over a real socket, with LLM_KNOWLEDGE_MAX_DISTANCE set. The
 * vector store is the deterministic fake of test/helpers/fakeVectorStore.ts: a question with the text of a knowledge
 * is at distance 0 from it, and a question of z letters only is far from every knowledge of the fixtures.
 */
import { describe, expect, it, vi } from 'vitest';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import { streamLlmResponse } from '../../src/controllers/llmController/index.ts';
import { getAllSettings } from '../../src/controllers/settingController/index.ts';
import Message from '../../src/models/message/index.ts';
import {
  ask,
  collectStream,
  connectVisitor,
  EVENT_TIMEOUT_MS,
  scriptFallbackIntent,
  scriptLlmStream,
  useChatServer,
} from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';

useTestDatabase();
useChatServer();

/** Asks the question with LLM_KNOWLEDGE_MAX_DISTANCE set, and returns the prompt sent to the LLM. */
async function promptFor(question: string): Promise<string> {
  // getAllSettings() is the live cache that getSetting reads
  const settings = (await getAllSettings()) as { LLM_KNOWLEDGE_MAX_DISTANCE?: unknown };
  const previous = settings.LLM_KNOWLEDGE_MAX_DISTANCE;
  settings.LLM_KNOWLEDGE_MAX_DISTANCE = 0.001;
  try {
    const visitor = await connectVisitor();
    scriptFallbackIntent();
    scriptLlmStream(['Sorry, ', 'I do not know.'], 10);
    const [chunks] = await Promise.all([collectStream(visitor.socket), ask(visitor, { text: question })]);
    expect(chunks.at(-1)).toMatchObject({ isDone: true });
    await vi.waitFor(
      async () => {
        const saved = await Message.findOne({ 'userMessage.content.text': question }).lean();
        expect(saved).toMatchObject({ generated: true, responseId: RESPONSE_ID.R_LLM });
      },
      { timeout: EVENT_TIMEOUT_MS },
    );
    const [prompt] = vi.mocked(streamLlmResponse).mock.calls[0] ?? [];
    return String(prompt);
  } finally {
    settings.LLM_KNOWLEDGE_MAX_DISTANCE = previous;
  }
}

describe('knowledges of the LLM prompt', () => {
  it('puts only the knowledges within LLM_KNOWLEDGE_MAX_DISTANCE in the prompt', async () => {
    const prompt = await promptFor('Robin Example masters JavaScript and knows Python.');

    expect(prompt).toContain('Robin Example masters JavaScript and knows Python.');
    expect(prompt).not.toContain('Robin Example enjoys fictional hiking');
  });

  it('answers with a prompt without knowledge when none is close enough to the question', async () => {
    const prompt = await promptFor('zzz zzz');

    expect(prompt).not.toContain('Robin Example');
    expect(prompt).not.toContain('undefined');
  });
});
