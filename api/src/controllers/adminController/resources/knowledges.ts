import type { AdminKnowledgeInput } from '@cv-assistant/contract/admin.ts';

import mongoose from 'mongoose';
import { z } from 'zod';

import type { AdminDocument, AdminResource } from './types.ts';

import { deleteVectorDocuments } from '../../../infra/redis/index.ts';
import KnowledgeModel from '../../../models/knowledge/index.ts';
import { logInfo } from '../../../utils/logger/index.ts';
import { updateKnowledgeEmbedding } from '../../llmController/knowledge/index.ts';
import { matches } from '../requestSchemas/index.ts';
import { DATE_FILTERS, readString } from './shared.ts';

const knowledgeBody = matches<AdminKnowledgeInput>()(z.strictObject({ key: z.string(), text: z.string() }));

/** A ValidationError on `key`, as save() would fail with it, but before the embedding is paid and written. */
function duplicateKeyError(key: string): mongoose.Error.ValidationError {
  const error = new mongoose.Error.ValidationError();
  error.addError('key', new mongoose.Error.ValidatorError({ message: 'Already used', path: 'key', value: key }));
  return error;
}

/** Embeds a new knowledge, or one whose key or text changed, in the Redis index of the current model. */
async function embedKnowledge(doc: AdminDocument): Promise<void> {
  if (!doc.isNew && !doc.isModified(['key', 'text'])) return;
  const key = readString(doc, 'key');
  if (await KnowledgeModel.exists({ _id: { $ne: doc._id }, key })) throw duplicateKeyError(key);
  const totalTokens = await updateKnowledgeEmbedding(String(doc._id), key, readString(doc, 'text'));
  void logInfo(
    { withStdOut: true },
    `Knowledge embedded from the admin, key=${key}, totalTokens=${String(totalTokens)}`,
  );
}

/** The knowledge base of the LLM: each write embeds the text first, and a failed embedding cancels it. */
export const knowledges: AdminResource = {
  beforeSave: embedKnowledge,
  createBody: knowledgeBody,
  defaultSort: { by: 'key', direction: 'asc' },
  filters: { _id: 'id', key: 'text', text: 'text', ...DATE_FILTERS },
  listFields: ['key', 'text', 'createdAt', 'updatedAt'],
  model: KnowledgeModel,
  name: 'knowledges',
  onCreateFailed: (doc) => deleteVectorDocuments('knowledges', String(doc._id)),
  remove: true,
  updateBody: knowledgeBody,
};
