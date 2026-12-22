/** Asks the questions that the LLM answers, over the socket of test/helpers/chatClient.ts. */
import { expect, vi } from 'vitest';

import type { Visitor } from './chatClient.ts';

import Message from '../../src/models/message/index.ts';
import { ask, collectStream, EVENT_TIMEOUT_MS, scriptFallbackIntent } from './chatClient.ts';
import { scriptLlmStream } from './fakeChatProvider.ts';

const COMPLETION_TOKENS = 10;

/** Asks a question that Dialogflow does not know, and waits until the answer the LLM streams is saved. */
export async function askLlm(visitor: Visitor, question: string, chunks: string[] = ['An answer.']): Promise<void> {
  scriptFallbackIntent();
  scriptLlmStream(chunks, COMPLETION_TOKENS);
  await Promise.all([collectStream(visitor.socket), ask(visitor, { text: question })]);
  await vi.waitFor(
    async () => {
      // the latest message, not the one with this text: a conversation can ask the same question twice
      const saved = await Message.findOne({ conversation: visitor.conversationId }).sort({ createdAt: 'desc' });
      expect(saved?.tokens?.completion).toBe(COMPLETION_TOKENS);
    },
    { timeout: EVENT_TIMEOUT_MS },
  );
}
