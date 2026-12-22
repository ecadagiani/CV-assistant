import type { ServerResponses, StreamChunk } from '@cv-assistant/contract/payloads.ts';

/** Asks the questions that the LLM answers, over the socket of test/helpers/chatClient.ts. */
import { expect, vi } from 'vitest';

import type { MessageDocument } from '../../src/models/message/index.ts';
import type { Visitor } from './chatClient.ts';
import type { Turn } from './fakeChatProvider.ts';

import Message from '../../src/models/message/index.ts';
import { ask, collectStream, EVENT_TIMEOUT_MS, scriptFallbackIntent, waitForReplyLock } from './chatClient.ts';
import { scriptLlmStream, scriptLlmTurns } from './fakeChatProvider.ts';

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

type ReplyEvent = ['send_responses', ServerResponses] | ['send_stream', StreamChunk];

/** The events of the next reply, in order, up to the one that ends it. */
function replyEvents({ socket }: Visitor): Promise<ReplyEvent[]> {
  return new Promise((resolve) => {
    const events: ReplyEvent[] = [];
    const onEvent = (...event: ReplyEvent): void => {
      events.push(event);
      if (event[0] === 'send_stream' || event[1].keepWaiting) return;
      socket.offAny(onEvent);
      resolve(events);
    };
    socket.onAny(onEvent);
  });
}

/**
 * Asks a question that Dialogflow does not know, which the LLM answers with these turns: none when the answer comes
 * from the semantic cache.
 *
 * @returns The events of the reply, the last one, which holds the complete answer, and the message once saved.
 */
export async function askLlmTurns(visitor: Visitor, question: string, turns: Turn[] = []) {
  await waitForReplyLock(visitor.userId);
  scriptFallbackIntent();
  scriptLlmTurns(turns, COMPLETION_TOKENS);
  const reply = replyEvents(visitor);
  visitor.socket.emit('send_userMessage', { content: { text: question }, type: 'DEFAULT' });
  const events = await reply;
  const answer = events.at(-1)?.[1] as ServerResponses;

  const saved = await vi.waitFor(
    async () => {
      const message: MessageDocument | null = await Message.findOne({
        conversation: visitor.conversationId,
        'userMessage.content.text': question,
      });
      if (!message?.responseId) throw new Error('The answer is not saved');
      return message;
    },
    { timeout: EVENT_TIMEOUT_MS },
  );
  return { answer, events, saved };
}
