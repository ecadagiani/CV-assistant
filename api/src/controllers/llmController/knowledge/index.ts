import _ from 'lodash';
import { Types } from 'mongoose';

import type { KnowledgeDocument } from '../../../models/knowledge/index.ts';
import type { MessageDocument } from '../../../models/message/index.ts';

import getRedisClient, { querySimilarVectorByKNN } from '../../../infra/redis/index.ts';
import KnowledgeModel from '../../../models/knowledge/index.ts';
import { logError, logInfo } from '../../../utils/logger/index.ts';
import { mapAsync } from '../../../utils/promise/index.ts';
import { getSetting } from '../../settingController/index.ts';
import { getEmbedding, getVectorStore } from '../embedding/index.ts';
import { deleteOrphanVectors } from '../orphanVectors/index.ts';

// https://redis.io/learn/howtos/solutions/vector/getting-started-vector

/** An entry of the knowledge base, as the prompt takes it. */
export type KnowledgeEntry = { knowledgeId: string; knowledgeText: null | string | undefined };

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

/** Embeds the text that MongoDB holds for a knowledge, and returns the tokens used. */
async function embedKnowledgeDocument({ _id, key, text }: KnowledgeDocument): Promise<number> {
  // An entry without text cannot be embedded: the provider refused it before, with its own error.
  if (typeof text !== 'string') throw new TypeError(`The knowledge ${key} has no text`);
  return updateKnowledgeEmbedding(_id, key, text);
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
      const tokens = await embedKnowledgeDocument(knowledge);
      totalTokens += tokens;
    },
    { concurrency: 4 },
  );
  return totalTokens;
}

/**
 * Deletes every knowledge whose key is not in `keys`, like the admin does: findOneAndDelete, whose hook of the model
 * deletes its Redis documents too.
 *
 * @returns How many knowledges were deleted.
 */
async function deleteKnowledgesNotIn(keys: readonly string[]): Promise<number> {
  const missing = await KnowledgeModel.find({ key: { $nin: keys } }, { key: 1 });
  for (const knowledge of missing) {
    await KnowledgeModel.findOneAndDelete({ _id: knowledge._id });
  }
  if (missing.length > 0) {
    void logInfo({ withStdOut: true }, `Knowledges deleted, keys=${missing.map(({ key }) => key).join(',')}`);
  }
  return missing.length;
}

/**
 * Populates the knowledge base with the provided knowledge entries. The vector of each entry then holds the text of
 * MongoDB, whether or not it is the text provided.
 *
 * @param knowledges - The knowledge entries to add to the knowledge base, or to update in it.
 * @param options.deleteMissing - If true, deletes afterwards every knowledge whose key is not in `knowledges`, but
 *   only when no entry failed: a renamed key whose new entry failed must keep its old one. `deleteSkipped` is then true.
 *   The vectors whose knowledge is gone from MongoDB are deleted too.
 * @param options.forceEmbedding - If true, forces the embedding of all provided knowledge entries.
 * @param options.updateIfTextChanged - If true, update the knowledge if the text has changed.
 * @returns How many entries were created, updated, deleted or failed, how many knowledges gone from MongoDB had their
 *   vectors deleted, the tokens used, and whether the deletes asked were skipped because an entry failed.
 * @throws {Error} If a knowledge entry is invalid.
 */
export async function populateKnowledgeBase(
  knowledges: readonly { key: string; text: string }[],
  {
    deleteMissing = false,
    forceEmbedding = false,
    updateIfTextChanged = false,
  }: {
    deleteMissing?: boolean | undefined;
    forceEmbedding?: boolean | undefined;
    updateIfTextChanged?: boolean | undefined;
  } = {},
): Promise<{
  created: number;
  deleted: number;
  deletedOrphanVectors: number;
  deleteSkipped: boolean;
  errors: number;
  totalTokens: number;
  updated: number;
}> {
  const redisClient = await getRedisClient();
  const { knowledges: knowledgesStore } = await getVectorStore();
  const result = {
    created: 0,
    deleted: 0,
    deletedOrphanVectors: 0,
    deleteSkipped: false,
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

        // The texts differ when Redis came back older than MongoDB, or when the embedding of an earlier update failed
        if (!redisData || forceEmbedding || _.get(redisData, 'knowledgeText') !== knowledge.text) {
          needsEmbedding = true;
        }

        if (needsEmbedding) {
          const tokens = await embedKnowledgeDocument(knowledge);
          result.totalTokens += tokens;
        }
      } catch (error) {
        console.error(`Error processing knowledge with key ${key}:`, error);
        result.errors++;
      }
    },
    { concurrency: 2 },
  );
  if (deleteMissing && result.errors > 0) {
    result.deleteSkipped = true;
    void logError(
      { withStdOut: true },
      `Knowledges not deleted: failed entries in the request (${String(result.errors)}), run it again`,
    );
  } else if (deleteMissing) {
    result.deleted = await deleteKnowledgesNotIn(knowledges.map(({ key }) => key));
    result.deletedOrphanVectors = await deleteOrphanVectors('knowledges');
  }
  return result;
}

/**
 * Finds the knowledge entries closest to a question.
 *
 * @param query.question - The question, embedded here when `questionEmbedding` is not given.
 * @param query.questionEmbedding - The embedding of the question, when the caller already has it.
 * @param query.resultCount - The most entries to return; the `LLM_KNOWLEDGE_COUNT` setting by default.
 * @param query.maxDistance - The farthest an entry can be from the question, a squared L2 distance; the
 *   `LLM_KNOWLEDGE_MAX_DISTANCE` setting when undefined. 0 or a negative value keeps every entry, however far.
 * @returns The entries, the closest first, possibly none, and the tokens used to embed the question.
 * @throws {Error} If neither the question nor its embedding is given.
 */
export async function getKnowledges({
  maxDistance,
  question = null,
  questionEmbedding = null,
  resultCount,
}: {
  maxDistance?: number | undefined;
  question?: null | string | undefined;
  questionEmbedding?: null | number[] | undefined;
  resultCount?: number | undefined;
}) {
  resultCount ??= await getSetting('LLM_KNOWLEDGE_COUNT');
  // the admin stores an emptied value as 0, and nothing checks its type: a number saved as a string counts,
  // an empty or non-numeric value gives 0, and 0 or a negative value disables the filter below
  const maxDistanceSetting: unknown = await getSetting('LLM_KNOWLEDGE_MAX_DISTANCE');
  maxDistance ??= Number(maxDistanceSetting) || 0;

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

  // KNN results are sorted by ascending distance, so filtering after the cut loses nothing
  const nearest = await querySimilarVectorByKNN(embedding, {
    indexKey: knowledges.indexKey,
    resultCount,
    returnFields: ['knowledgeText', 'knowledgeId'],
    vectorField: 'knowledgeVector',
  });
  // Redis returns the distance as a string, in the score field the KNN query names
  const withDistance = nearest.map((document) => ({
    distance: Number(document['score']),
    // The returned fields of the index, as updateKnowledgeEmbedding wrote them
    knowledgeId: document['knowledgeId'] as string,
    knowledgeText: document['knowledgeText'] as string | undefined,
  }));

  return {
    knowledges: maxDistance > 0 ? withDistance.filter(({ distance }) => distance <= maxDistance) : withDistance,
    totalTokens,
  };
}

/** Finds entries by id in MongoDB, in the order given, without those deleted since. */
export async function findKnowledges(ids: string[]): Promise<KnowledgeEntry[]> {
  if (ids.length === 0) return [];
  // MongoDB returns the entries in its own order
  const entries = _.keyBy(await KnowledgeModel.find({ _id: { $in: ids } }), ({ _id }) => _id.toString());
  return ids.flatMap((id) => (entries[id] ? [{ knowledgeId: id, knowledgeText: entries[id].text }] : []));
}

/**
 * Finds the knowledge entries closest to the question of a message, and records them on it: the prompt of the next
 * answers reads them there (see getPreviousKnowledges).
 *
 * @see getKnowledges for the query.
 */
export async function retrieveKnowledges(
  message: Pick<MessageDocument, 'knowledges'>,
  query: Parameters<typeof getKnowledges>[0],
): ReturnType<typeof getKnowledges> {
  const retrieved = await getKnowledges(query);
  message.knowledges = retrieved.knowledges.map(({ knowledgeId }) => new Types.ObjectId(knowledgeId));
  return retrieved;
}
