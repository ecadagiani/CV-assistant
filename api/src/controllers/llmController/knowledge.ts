/** Writes the knowledge base: the texts in MongoDB, and their vectors in Redis. */
import type { Types } from 'mongoose';

import _ from 'lodash';
import { z } from 'zod';

import type { KnowledgeDocument } from '../../models/knowledge.ts';

import { readVectorDocument, saveVectorDocument } from '../../infra/redis/vectorDocuments.ts';
import { KnowledgeModel } from '../../models/knowledge.ts';
import { logError, logInfo } from '../../utils/logger.ts';
import { mapAsync } from '../../utils/promise.ts';
import { getEmbedding, getVectorStore } from './embedding.ts';
import { deleteOrphanVectors } from './orphanVectors.ts';

/** Embeds a knowledge with the current embedding model, and returns the tokens used. */
export async function updateKnowledgeEmbedding(
  knowledgeId: string | Types.ObjectId,
  key: string,
  text: string,
): Promise<number> {
  const { knowledges: store, model } = await getVectorStore();
  const { embedding, totalTokens } = await getEmbedding(text, model);
  await saveVectorDocument(store, knowledgeId.toString(), {
    knowledgeId: knowledgeId.toString(),
    knowledgeKey: key,
    knowledgeText: text,
    knowledgeVector: embedding,
  });
  return totalTokens;
}

/** Embeds every knowledge again, and returns the tokens used. */
export async function reEmbedAllKnowledge(): Promise<number> {
  const knowledges = await KnowledgeModel.find();
  return _.sum(await mapAsync(knowledges, embedKnowledge, { concurrency: 4 }));
}

async function embedKnowledge({ _id, key, text }: KnowledgeDocument): Promise<number> {
  if (!text) throw new TypeError(`The knowledge ${key} has no text`);
  return updateKnowledgeEmbedding(_id, key, text);
}

/** What an entry needs to join the base. */
export const newKnowledgeSchema = z.object({ key: z.string().min(1), text: z.string().min(1) });

type NewKnowledge = z.output<typeof newKnowledgeSchema>;

type UpdateOptions = {
  /** Embeds the text again even if Redis already holds it. */
  forceEmbedding?: boolean | undefined;
  /** Without it, a knowledge that exists keeps its text: it may have been edited in the admin. */
  updateIfTextChanged?: boolean | undefined;
};

type PopulateOptions = {
  /** Deletes the knowledges that are not in the list, and the vectors that no knowledge owns any more. */
  deleteMissing?: boolean | undefined;
} & UpdateOptions;

/** What a sync of the knowledge base did. `deleteSkipped`: a failed entry kept `deleteMissing` from deleting anything. */
type PopulateResult = {
  created: number;
  deleted: number;
  deletedOrphanVectors: number;
  deleteSkipped: boolean;
  errors: number;
  totalTokens: number;
  updated: number;
};

/** Adds the knowledges that the base lacks, and embeds those whose text in MongoDB is not the one of Redis. */
export async function populateKnowledgeBase(
  knowledges: readonly NewKnowledge[],
  { deleteMissing = false, ...options }: PopulateOptions = {},
): Promise<PopulateResult> {
  const syncs = await mapAsync(knowledges, (knowledge) => syncKnowledge(knowledge, options), { concurrency: 2 });
  const { created = 0, updated = 0 } = _.countBy(syncs, 'change');
  const errors = syncs.filter(({ hasFailed }) => hasFailed).length;
  const totalTokens = _.sumBy(syncs, 'tokens');
  const result = { created, deleted: 0, deletedOrphanVectors: 0, deleteSkipped: false, errors, totalTokens, updated };
  if (!deleteMissing) return result;

  // a renamed key whose new entry failed must keep its old one
  if (errors > 0) {
    logError(
      { withStdOut: true },
      `Knowledges not deleted: failed entries in the request (${String(errors)}), run it again`,
    );
    return { ...result, deleteSkipped: true };
  }
  const deleted = await deleteKnowledgesNotIn(knowledges.map(({ key }) => key));
  const deletedOrphanVectors = await deleteOrphanVectors('knowledges');
  return { ...result, deleted, deletedOrphanVectors };
}

type KnowledgeSync = { change?: 'created' | 'updated' | undefined; hasFailed: boolean; tokens: number };

/** Never throws: a knowledge that fails does not keep the others from being written. */
async function syncKnowledge(
  { key, text }: NewKnowledge,
  { forceEmbedding, updateIfTextChanged }: UpdateOptions,
): Promise<KnowledgeSync> {
  let change: KnowledgeSync['change'];
  try {
    let knowledge = await KnowledgeModel.findOne({ key });
    if (!knowledge) {
      knowledge = await KnowledgeModel.create({ key, text });
      change = 'created';
    } else if (updateIfTextChanged && knowledge.text !== text) {
      await knowledge.set({ text }).save();
      change = 'updated';
    }
    const isUpToDate = !forceEmbedding && (await getEmbeddedText(knowledge._id)) === knowledge.text;
    return { change, hasFailed: false, tokens: isUpToDate ? 0 : await embedKnowledge(knowledge) };
  } catch (error) {
    logError({ withStdOut: true }, `The knowledge ${key} was not synced`, error);
    return { change, hasFailed: true, tokens: 0 };
  }
}

/** Reads the text behind the vector of a knowledge. Redis can hold an older one, or none. */
async function getEmbeddedText(knowledgeId: Types.ObjectId): Promise<unknown> {
  const { knowledges: store } = await getVectorStore();
  const document = await readVectorDocument(store, knowledgeId.toString());
  return document?.['knowledgeText'];
}

async function deleteKnowledgesNotIn(keys: string[]): Promise<number> {
  const missing = await KnowledgeModel.find({ key: { $nin: keys } }, { key: 1 });
  // one by one: the hook of findOneAndDelete deletes the vectors
  for (const knowledge of missing) {
    await KnowledgeModel.findOneAndDelete({ _id: knowledge._id });
  }
  if (missing.length > 0) {
    logInfo({ withStdOut: true }, `Knowledges deleted, keys=${missing.map(({ key }) => key).join(',')}`);
  }
  return missing.length;
}
