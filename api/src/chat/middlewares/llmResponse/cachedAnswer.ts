/** The semantic cache of the LLM answers: reads an answer from it, and saves a new one. */
import type { Types } from 'mongoose';

import _ from 'lodash';

import type { SemanticCacheDocument } from '../../../models/semanticCache/index.ts';
import type { ChatMessage } from '../../types.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import {
  addResponseToSemanticCache,
  createSemanticCache,
} from '../../../controllers/llmController/semanticCache/index.ts';
import { buildDisplayedLayouts } from '../../../controllers/llmController/tools/displayLayout/index.ts';

type CachedResponse = SemanticCacheDocument['responses'][number];

/**
 * Gives the message the answer of a cache, as the LLM gave it to the visitor who asked first. The layouts are built
 * again from the calls of the LLM, with the data of today, and findButtons reads its replies there too.
 */
export function answerFromCache(
  message: ChatMessage,
  cache: SemanticCacheDocument,
  { response, searchedKnowledges, toolCalls }: CachedResponse,
): void {
  message.toolCalls = toolCalls.map(({ input, name }) => ({ input: input as unknown, name: name ?? undefined }));
  // the entries searched first, as search_knowledge puts them
  message.knowledges = _.uniqBy([...searchedKnowledges, ...message.knowledges], String);
  message.responses = [
    { content: { isVerified: cache.isVerified, text: response }, type: RESPONSE_TYPE.LLM_RESPONSE },
    ...buildDisplayedLayouts(message),
  ];
  message.tokens = { completion: 0, embedding: message.tokens?.embedding };
  message.model = cache.model;
  message.modelSize = cache.modelSize;
  message.semanticCache = cache._id;
  message.semanticCacheCreated = false;
  message.generated = false;
}

type Asked = {
  language: string | undefined;
  prompt: string;
  question: string;
  questionEmbedding: number[];
  /** The entries retrieved for the question, before the LLM searched for others. */
  retrievedKnowledges: Types.ObjectId[];
};

/**
 * Saves the answer of the message in the cache: in the entry found for the question when it lacks this language, or in
 * a new one. An entry that cannot be used stays as it is, and a blank answer is not saved.
 */
export async function cacheAnswer(
  message: ChatMessage,
  cache: null | SemanticCacheDocument,
  { language, prompt, question, questionEmbedding, retrievedKnowledges }: Asked,
): Promise<void> {
  if (cache && !cache.shouldUseCache) {
    message.semanticCache = cache._id;
    message.semanticCacheCreated = false;
    return;
  }
  // the first response is the text of the LLM
  const { text: response } = message.responses[0]?.content as { text: string };
  // an entry would repeat the blank answer to other visitors
  if (!response.trim()) return;

  const { model, modelSize } = message;
  if (!model || !modelSize) throw new TypeError('The answer to cache names no model');
  const answer = {
    language,
    response,
    searchedKnowledges: _.differenceBy(message.knowledges, retrievedKnowledges, String),
    toolCalls: message.toolCalls,
  };
  const savedCache = cache
    ? await addResponseToSemanticCache({ ...answer, semanticCache: cache })
    : await createSemanticCache({
        ...answer,
        messageId: message._id,
        model,
        modelSize,
        prompt,
        question,
        questionEmbedding,
      });
  message.semanticCache = savedCache._id;
  message.semanticCacheCreated = true;
}
