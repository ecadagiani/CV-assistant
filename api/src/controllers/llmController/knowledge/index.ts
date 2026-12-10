import type { Types } from 'mongoose';

import getRedisClient, { querySimilarVectorByKNN } from '../../../infra/redis/index.ts';
import KnowledgeModel from '../../../models/knowledge/index.ts';
import { mapAsync } from '../../../utils/promise/index.ts';
import { getSetting } from '../../settingController/index.ts';
import { getEmbedding, getVectorStore } from '../embedding/index.ts';

// https://redis.io/learn/howtos/solutions/vector/getting-started-vector

/**
 * Updates the embedding of a knowledge entry in Redis, for the current embedding model.
 *
 * @param knowledgeId - The unique identifier of the knowledge entry.
 * @param key - The key associated with the knowledge entry.
 * @param text - The text content of the knowledge entry.
 * @returns The total number of tokens used for embedding.
 * @throws {Error} If there's an issue updating the embedding or storing in Redis.
 */
export async function updateKnowledgeEmbedding(
  knowledgeId: string | Types.ObjectId,
  key: string,
  text: string,
): Promise<number> {
  const redisClient = await getRedisClient();
  const { knowledges, model } = await getVectorStore();
  const { embedding, totalTokens } = await getEmbedding(text, model);
  await redisClient.json.set(`${knowledges.keyPrefix}:${knowledgeId.toString()}`, '$', {
    knowledgeId: knowledgeId.toString(),
    knowledgeKey: key,
    knowledgeText: text,
    knowledgeVector: embedding,
  });
  return totalTokens;
}

/**
 * Re-embeds all knowledge entries in the database and Redis.
 *
 * @returns The total number of tokens used for re-embedding.
 * @throws {Error} If there's an issue re-embedding any knowledge entry.
 */
export async function reEmbedAllKnowledge(): Promise<number> {
  const knowledges = await KnowledgeModel.find({});
  let totalTokens = 0;
  await mapAsync(
    knowledges,
    async (knowledge) => {
      // An entry without text cannot be embedded: the provider refused it before, with its own error.
      if (typeof knowledge.text !== 'string') throw new TypeError(`The knowledge ${knowledge.key} has no text`);
      const tokens = await updateKnowledgeEmbedding(knowledge._id, knowledge.key, knowledge.text);
      totalTokens += tokens;
    },
    { concurrency: 4 },
  );
  return totalTokens;
}

/**
 * Populates the knowledge base with the provided knowledge entries.
 *
 * @param knowledges - The knowledge entries to add to the knowledge base, or to update in it.
 * @param options.forceEmbedding - If true, forces the embedding of all provided knowledge entries.
 * @param options.updateIfTextChanged - If true, update the knowledge if the text has changed.
 * @returns How many entries were created, updated or failed, and the tokens used.
 * @throws {Error} If a knowledge entry is invalid.
 */
export async function populateKnowledgeBase(
  knowledges: readonly { key: string; text: string }[],
  {
    forceEmbedding = false,
    updateIfTextChanged = false,
  }: { forceEmbedding?: boolean | undefined; updateIfTextChanged?: boolean | undefined } = {},
): Promise<{ created: number; errors: number; totalTokens: number; updated: number }> {
  const redisClient = await getRedisClient();
  const { knowledges: knowledgesStore } = await getVectorStore();
  const result = {
    created: 0,
    errors: 0,
    totalTokens: 0,
    updated: 0,
  };

  await mapAsync(
    knowledges,
    async ({ key, text }) => {
      if (!key || !text) {
        throw new Error('Invalid knowledge');
      }

      try {
        let knowledge = await KnowledgeModel.findOne({ key });
        let needsEmbedding = false;

        if (!knowledge) {
          // Create new knowledge
          knowledge = new KnowledgeModel({ key, text });
          await knowledge.save();
          result.created++;
          needsEmbedding = true;
        } else if (updateIfTextChanged && knowledge.text !== text) {
          // check if text has changed
          knowledge.text = text;
          await knowledge.save();
          result.updated++;
          needsEmbedding = true;
        }

        // Check Redis
        const redisKey = `${knowledgesStore.keyPrefix}:${knowledge._id.toString()}`;
        const redisData = await redisClient.json.get(redisKey);

        if (!redisData || forceEmbedding) {
          needsEmbedding = true;
        }
        if (updateIfTextChanged && knowledge.text !== text) {
          needsEmbedding = true;
        }

        if (needsEmbedding) {
          const tokens = await updateKnowledgeEmbedding(knowledge._id, key, text);
          result.totalTokens += tokens;
        }
      } catch (error) {
        console.error(`Error processing knowledge with key ${key}:`, error);
        result.errors++;
      }
    },
    { concurrency: 2 },
  );
  return result;
}

/**
 * Finds the knowledge entries closest to a question.
 *
 * @param query.question - The question, embedded here when `questionEmbedding` is not given.
 * @param query.questionEmbedding - The embedding of the question, when the caller already has it.
 * @param query.resultCount - The most entries to return; the `LLM_KNOWLEDGE_COUNT` setting by default.
 * @param query.maxDistance - The farthest an entry can be from the question, a squared L2 distance; the
 *   `LLM_KNOWLEDGE_MAX_DISTANCE` setting by default. 0 keeps every entry, however far.
 * @returns The entries, the closest first, possibly none, and the tokens used to embed the question.
 * @throws {Error} If neither the question nor its embedding is given.
 */
export async function getKnowledges({
  maxDistance = null,
  question = null,
  questionEmbedding = null,
  resultCount = null,
}: {
  maxDistance?: null | number | undefined;
  question?: null | string | undefined;
  questionEmbedding?: null | number[] | undefined;
  resultCount?: null | number | undefined;
}) {
  /* eslint-disable @typescript-eslint/prefer-nullish-coalescing -- 0 asks for the default too */
  resultCount ||= await getSetting('LLM_KNOWLEDGE_COUNT');
  // the admin stores an emptied value as 0, and nothing checks its type: anything but a positive number disables it
  const maxDistanceSetting: unknown = await getSetting('LLM_KNOWLEDGE_MAX_DISTANCE');
  maxDistance ||= Number(maxDistanceSetting) || 0;
  /* eslint-enable @typescript-eslint/prefer-nullish-coalescing */

  const { knowledges, model } = await getVectorStore();
  let embedding = questionEmbedding;
  let totalTokens = 0;
  if (!embedding) {
    if (!question) {
      throw new Error('Question or questionEmbedding must be provided');
    }
    const embeddingResponse = await getEmbedding(question, model);
    embedding = embeddingResponse.embedding;
    totalTokens = embeddingResponse.totalTokens;
  }

  // the k nearest, the closest first: the ones within the distance are their first ones, so k needs no margin
  const nearest = await querySimilarVectorByKNN(embedding, {
    indexKey: knowledges.indexKey,
    resultCount,
    returnFields: ['knowledgeText', 'knowledgeId'],
    vectorField: 'knowledgeVector',
  });
  // Redis returns the distance as a string, in the score field the KNN query names
  const withDistance = nearest.map((document) => ({
    distance: Number(document['score']),
    knowledgeId: document['knowledgeId'],
    knowledgeText: document['knowledgeText'],
  }));

  return {
    knowledges: maxDistance > 0 ? withDistance.filter(({ distance }) => distance <= maxDistance) : withDistance,
    totalTokens,
  };
}
