import type { ConversationDocument } from '../../../models/conversation/index.ts';
import type { MessageDocument } from '../../../models/message/index.ts';
import type { LlmStreamItem } from '../chat/index.ts';
import type { KnowledgeEntry } from '../knowledge/index.ts';

import { streamLlmResponse } from '../chat/index.ts';
import { parsePreviousMessagesForLLM } from '../parsePreviousMessage/index.ts';
import { getPreviousKnowledges } from '../previousKnowledges/index.ts';
import { createPrompt } from '../prompt/index.ts';

type AnswerOptions = {
  /** The entries retrieved for the question (see retrieveKnowledges). */
  knowledges: KnowledgeEntry[];
  /** The provider:model id. */
  model: string;
  /** The `LLM_PROMPT` setting when omitted. */
  promptTemplate?: string | undefined;
  question: string;
  /** Aborted when nobody waits for the answer any more. */
  signal?: AbortSignal | undefined;
  userId: { toString: () => string };
};

/**
 * Prepares the answer of the LLM to the question of a message: the prompt with the knowledge of the question and of the
 * previous answers, the history, and the tools. The chat and the admin test route both answer through it.
 *
 * @param conversation - The conversation, whose previous messages are read.
 * @param message - The message of the question: the tools add to it what they find while the stream is read.
 * @returns The stream, which sends nothing to the LLM before its first `next()`, with the prompt and the knowledge
 *   entries of the previous answers that it holds.
 */
export async function startAnswer(
  conversation: Pick<ConversationDocument, 'findPreviousMessagesNotEmpty'>,
  message: MessageDocument,
  { knowledges, model, promptTemplate, question, signal, userId }: AnswerOptions,
): Promise<{ previousKnowledges: KnowledgeEntry[]; prompt: string; stream: AsyncGenerator<LlmStreamItem> }> {
  const previousKnowledges = await getPreviousKnowledges(conversation, message);
  const prompt = await createPrompt([...knowledges, ...previousKnowledges], question, promptTemplate);
  const previousMessages = await parsePreviousMessagesForLLM(conversation, message);
  const previousKnowledgeIds = previousKnowledges.map(({ knowledgeId }) => knowledgeId);
  const context = { message, previousKnowledgeIds, userId };
  const stream = streamLlmResponse(prompt, question, userId, previousMessages, { context, model, signal });
  return { previousKnowledges, prompt, stream };
}
