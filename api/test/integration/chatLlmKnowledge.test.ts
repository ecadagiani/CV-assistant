/**
 * The knowledges put in the prompt of the LLM fallback, over a real socket, with LLM_KNOWLEDGE_MAX_DISTANCE set. The
 * vector store is the deterministic fake of test/helpers/fakeVectorStore.ts: a question with the text of a knowledge
 * is at distance 0 from it, and a question of z letters only is far from every knowledge of the fixtures.
 */
import { describe, expect, it, vi } from 'vitest';

import { streamLlmResponse } from '../../src/controllers/llmController/index.ts';
import { askLlm } from '../helpers/askLlm.ts';
import { connectVisitor, useChatServer } from '../helpers/chatClient.ts';
import { useTestDatabase } from '../helpers/database.ts';
import { withSetting } from '../helpers/liveSettings.ts';

useTestDatabase();
useChatServer();

/** Asks the question with LLM_KNOWLEDGE_MAX_DISTANCE set, and returns the prompt sent to the LLM. */
function promptFor(question: string): Promise<string> {
  return withSetting('LLM_KNOWLEDGE_MAX_DISTANCE', 0.001, async () => {
    const visitor = await connectVisitor();
    await askLlm(visitor, question);
    const [prompt] = vi.mocked(streamLlmResponse).mock.calls[0] ?? [];
    return String(prompt);
  });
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
