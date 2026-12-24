import type { Types } from 'mongoose';

import type { LlmStreamItem } from './completion.ts';
import type { PreviousMessage } from './history.ts';
import type { KnowledgeEntry } from './knowledgeSearch.ts';
import type { AnswerDraft } from './tools/types.ts';

import { streamCompletion } from './completion.ts';
import { getHistory } from './history.ts';
import { getPreviousKnowledges } from './previousKnowledges.ts';
import { createPrompt } from './prompt.ts';

type AnswerRequest = {
  conversationId?: Types.ObjectId | undefined;
  /** The entries found for the question (see getKnowledges). */
  knowledges: KnowledgeEntry[];
  /** Chooses the text of a previous answer stored in both languages. */
  language?: string | undefined;
  /** A provider:model id. */
  model: string;
  /** Those before the question, oldest first. */
  previousMessages: PreviousMessage[];
  /** The LLM_PROMPT setting by default. */
  promptTemplate?: string | undefined;
  question: string;
  /** To abort once nobody waits for the answer. */
  signal?: AbortSignal | undefined;
  userId: string;
};

type StartedAnswer = {
  /** What the tools leave, complete once the stream is over. */
  draft: AnswerDraft;
  /** The entries of the previous answers, which the prompt holds too. */
  previousKnowledges: KnowledgeEntry[];
  prompt: string;
  stream: AsyncGenerator<LlmStreamItem>;
};

/**
 * Prepares the answer of the LLM to a question, for the chat and for the test route: its prompt, the previous exchanges
 * and its tools. Nothing leaves for the LLM before the first `next()` of the stream.
 */
export async function startAnswer({
  conversationId,
  knowledges,
  language,
  model,
  previousMessages,
  promptTemplate,
  question,
  signal,
  userId,
}: AnswerRequest): Promise<StartedAnswer> {
  const history = await getHistory(previousMessages, language);
  const previousKnowledges = await getPreviousKnowledges(previousMessages, knowledges);
  const knowledgesInPrompt = [...knowledges, ...previousKnowledges];
  const prompt = await createPrompt(knowledgesInPrompt, question, promptTemplate);

  const draft: AnswerDraft = { embeddingTokens: 0, searchedKnowledges: [], toolCalls: [] };
  const toolContext = {
    draft,
    knowledgeIdsInPrompt: knowledgesInPrompt.map(({ knowledgeId }) => knowledgeId),
    logContext: { conversationId, userId },
  };
  const stream = streamCompletion({ history, model, prompt, question, signal, toolContext, userId });
  return { draft, previousKnowledges, prompt, stream };
}
