import { Types } from 'mongoose';

import type { KnowledgeEntry } from '../../../controllers/llmController/knowledgeSearch.ts';
import type { SemanticCacheDocument } from '../../../models/semanticCache.ts';
import type { ChatMessage } from '../../types.ts';

import { searchKnowledges } from '../../../controllers/llmController/knowledgeSearch.ts';
import { checkSemanticCache } from '../../../controllers/llmController/semanticCache.ts';

/** A question of the visitor, with what the API holds about it. */
export type Question = {
  /** The cache of a close question, whose answer may not be usable (see findUsableResponse). */
  cache: null | SemanticCacheDocument;
  embedding: number[];
  /** The closest first. */
  knowledges: KnowledgeEntry[];
  language: string | undefined;
  text: string;
};

/** Looks for the question of a message in the semantic cache and in the knowledge base, and records the search on it. */
export async function lookUpQuestion(message: ChatMessage): Promise<Question> {
  const text = message.userMessage.content?.text;
  if (text === undefined) throw new TypeError('The user message has no text');
  const language = message.detectedLanguage ?? message.language;

  const { questionEmbedding, semanticCache, totalTokens } = await checkSemanticCache(text, language, message._id);
  const { knowledges } = await searchKnowledges({ questionEmbedding });
  // even for an answer from the cache: the next answers read them
  message.knowledges = knowledges.map(({ knowledgeId }) => new Types.ObjectId(knowledgeId));
  message.tokens = { embedding: totalTokens };
  return { cache: semanticCache, embedding: questionEmbedding, knowledges, language, text };
}
