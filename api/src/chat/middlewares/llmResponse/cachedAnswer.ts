/** The semantic cache of the LLM answers: reads an answer from it, and saves a new one. */
import type { SemanticCacheDocument } from '../../../models/semanticCache/index.ts';
import type { ChatMessage } from '../../types.ts';

import { RESPONSE_TYPE } from '../../../constants.ts';
import {
  addResponseToSemanticCache,
  createSemanticCache,
} from '../../../controllers/llmController/semanticCache/index.ts';

type CachedResponse = SemanticCacheDocument['responses'][number];

/** Gives the message the answer of a cache, as the LLM gave it to the visitor who asked first. */
export function answerFromCache(
  message: ChatMessage,
  cache: SemanticCacheDocument,
  { response }: CachedResponse,
): void {
  message.responses = [{ content: { isVerified: cache.isVerified, text: response }, type: RESPONSE_TYPE.LLM_RESPONSE }];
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
};

/**
 * Saves the answer of the message in the cache: in the entry found for the question when it lacks this language, or in
 * a new one. An entry that cannot be used stays as it is, and a blank answer is not saved.
 */
export async function cacheAnswer(
  message: ChatMessage,
  cache: null | SemanticCacheDocument,
  { language, prompt, question, questionEmbedding }: Asked,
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
  const savedCache = cache
    ? await addResponseToSemanticCache({ language, response, semanticCache: cache })
    : await createSemanticCache({
        language,
        messageId: message._id,
        model,
        modelSize,
        prompt,
        question,
        questionEmbedding,
        response,
      });
  message.semanticCache = savedCache._id;
  message.semanticCacheCreated = true;
}
