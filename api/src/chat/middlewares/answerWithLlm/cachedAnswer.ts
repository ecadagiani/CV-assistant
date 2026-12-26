/** The semantic cache of the LLM answers: gives an answer it holds, and saves a new one. */
import type { Types } from 'mongoose';

import _ from 'lodash';

import { RESPONSE_ID } from '#resources/constants/responseId.ts';

import type { SemanticCacheDocument } from '../../../models/semanticCache.ts';
import type { ChatMessage } from '../../types.ts';
import type { StartedAnswer } from './streamAnswer.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import { createSemanticCache } from '../../../controllers/llmController/semanticCache.ts';
import { buildDisplayedLayouts } from '../../../controllers/llmController/tools/displayLayout.ts';
import { getAnswerText } from './streamAnswer.ts';

/** What an answer is rebuilt from. */
type CachedResponse = {
  response?: null | string;
  searchedKnowledges: Types.ObjectId[];
  toolCalls: { input?: unknown; name?: null | string }[];
};

/** Gives a message the answer of a cache, as if the LLM had just written it. The layouts show the data of today. */
export function answerFromCache(
  message: ChatMessage,
  cache: SemanticCacheDocument,
  { response, searchedKnowledges, toolCalls }: CachedResponse,
): void {
  message.responseId = RESPONSE_ID.R_LLM;
  message.toolCalls = toolCalls.map(({ input, name }) => ({ input, name: name ?? undefined }));
  message.responses = [
    { content: { isVerified: cache.isVerified, text: response }, type: RESPONSE_TYPE.LLM_RESPONSE },
    ...buildDisplayedLayouts(message),
  ];
  message.knowledges = _.uniqBy([...searchedKnowledges, ...message.knowledges], String);
  message.generated = false;
  message.model = cache.model;
  message.modelSize = cache.modelSize;
  message.semanticCache = cache._id;
  message.semanticCacheCreated = false;
  message.tokens = { completion: 0, embedding: message.tokens?.embedding };
}

/**
 * Saves a new answer in the semantic cache. A cache already found for the question stays as it is, even without an
 * answer in this language: the admin approved it as a whole, so an answer added to it would pass for reviewed.
 */
export async function cacheAnswer(
  message: ChatMessage,
  { model, modelSize, prompt, question, toolTrace }: Omit<StartedAnswer, 'items'>,
): Promise<void> {
  const cache =
    question.cache ??
    (await createSemanticCache({
      language: question.language,
      messageId: message._id,
      model,
      modelSize,
      prompt,
      question: question.text,
      questionEmbedding: question.embedding,
      response: getAnswerText(message),
      searchedKnowledges: toolTrace.searchedKnowledges,
      toolCalls: toolTrace.toolCalls,
    }));
  message.semanticCache = cache._id;
  message.semanticCacheCreated = !question.cache;
}
