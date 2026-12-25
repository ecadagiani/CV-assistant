/** Finds entries of the knowledge base: the closest to a question in Redis, or by id in MongoDB. */
import _ from 'lodash';

import type { EmbeddingResult } from './providers/types.ts';

import { findNearestDocuments } from '../../infra/redis/vectorDocuments.ts';
import { KnowledgeModel } from '../../models/knowledge.ts';
import { getSettings } from '../settingController/index.ts';
import { getEmbedding, getVectorStore } from './embedding.ts';

/** An entry of the knowledge base, as the prompt takes it. */
export type KnowledgeEntry = { knowledgeId: string; knowledgeText: null | string | undefined };

/** What a search replaces of the settings. */
export type KnowledgeLimits = {
  /** The farthest an entry can be, as a squared L2 distance. 0 keeps them all. LLM_KNOWLEDGE_MAX_DISTANCE by default. */
  maxDistance?: number | undefined;
  /** LLM_KNOWLEDGE_COUNT by default. */
  resultCount?: number | undefined;
};

type KnowledgeQuery = {
  question?: string | undefined;
  /** Spares the embedding of the question, for a caller that already has it. */
  questionEmbedding?: number[] | undefined;
} & KnowledgeLimits;

/** Finds the entries closest to a question, the closest first, and counts the tokens used to embed it. */
export async function searchKnowledges({ maxDistance, question, questionEmbedding, resultCount }: KnowledgeQuery) {
  const settings = await getSettings('LLM_KNOWLEDGE_COUNT', 'LLM_KNOWLEDGE_MAX_DISTANCE');
  const { knowledges: store, model } = await getVectorStore();
  const { embedding, totalTokens } = questionEmbedding
    ? { embedding: questionEmbedding, totalTokens: 0 }
    : await embedQuestion(question, model);

  const nearest = await findNearestDocuments(embedding, {
    indexKey: store.indexKey,
    resultCount: resultCount ?? settings.LLM_KNOWLEDGE_COUNT,
    returnFields: ['knowledgeText', 'knowledgeId'],
    vectorField: 'knowledgeVector',
  });

  const limit = maxDistance ?? settings.LLM_KNOWLEDGE_MAX_DISTANCE;
  // a setting emptied or mistyped in the admin is not above 0 either
  const knowledges = limit > 0 ? nearest.filter(({ distance }) => distance <= limit) : nearest;
  return { knowledges, totalTokens };
}

async function embedQuestion(question: string | undefined, model: string): Promise<EmbeddingResult> {
  if (!question) throw new Error('Question or questionEmbedding must be provided');
  return getEmbedding(question, model);
}

/** Finds the entries of these ids, in the same order, without those deleted since. */
export async function getKnowledgesByIds(ids: string[]): Promise<KnowledgeEntry[]> {
  if (ids.length === 0) return [];
  const entries = _.keyBy(await KnowledgeModel.find({ _id: { $in: ids } }), ({ _id }) => _id.toString());
  return ids.flatMap((id) => (entries[id] ? [{ knowledgeId: id, knowledgeText: entries[id].text }] : []));
}
