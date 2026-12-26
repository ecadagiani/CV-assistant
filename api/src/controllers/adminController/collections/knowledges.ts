import type { AdminKnowledgeInput } from '@cv-assistant/contract/admin.ts';

import { matches } from '@cv-assistant/contract/schema.ts';
import mongoose from 'mongoose';
import { z } from 'zod';

import type { AdminCollection, AdminDocument } from './types.ts';

import { deleteVectorDocuments } from '../../../infra/redis/vectorDocuments.ts';
import { KnowledgeModel } from '../../../models/knowledge.ts';
import { logInfo } from '../../../utils/logger.ts';
import { newKnowledgeSchema, updateKnowledgeEmbedding } from '../../llmController/knowledge.ts';
import { DATE_FILTERS, readString } from './shared.ts';

const knowledgeBodySchema = matches<AdminKnowledgeInput>()(z.strictObject(newKnowledgeSchema.shape));

/** What the LLM knows, found by the embedding of each text. */
export const knowledges: AdminCollection = {
  beforeSave: embedKnowledge,
  createBodySchema: knowledgeBodySchema,
  defaultSort: { by: 'key', direction: 'asc' },
  filters: { _id: 'id', key: 'text', text: 'text', ...DATE_FILTERS },
  listFields: ['key', 'text', 'createdAt', 'updatedAt'],
  model: KnowledgeModel,
  name: 'knowledges',
  onCreateFailed: (doc) => deleteVectorDocuments('knowledges', String(doc._id)),
  updateBodySchema: knowledgeBodySchema,
};

async function embedKnowledge(doc: AdminDocument): Promise<void> {
  if (!doc.isModified(['key', 'text'])) return;
  const key = readString(doc, 'key');
  // save() would refuse it too, but once the embedding is paid and written
  if (await KnowledgeModel.exists({ _id: { $ne: doc._id }, key })) throw duplicateKeyError(key);
  const totalTokens = await updateKnowledgeEmbedding(String(doc._id), key, readString(doc, 'text'));
  logInfo({ withStdOut: true }, `Knowledge embedded from the admin, key=${key}, totalTokens=${String(totalTokens)}`);
}

function duplicateKeyError(key: string): mongoose.Error.ValidationError {
  const error = new mongoose.Error.ValidationError();
  error.addError('key', new mongoose.Error.ValidatorError({ message: 'Already used', path: 'key', value: key }));
  return error;
}
