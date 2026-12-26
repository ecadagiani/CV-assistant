/**
 * The writes go through save() and findOneAndDelete, one document at a time, so that the hooks of the models run.
 * Avoid findOneAndUpdate: it skips the save hooks, and does not tell which paths changed.
 */
import type { AdminBulkDeleteResponse } from '@cv-assistant/contract/admin.ts';
import type { Request, Response } from 'express';

import type { AdminCollection, AdminDocument } from '../../../controllers/adminController/collections/types.ts';

import { bulkDeleteBodySchema } from '../../../controllers/adminController/requestSchemas/index.ts';
import { logError } from '../../../utils/logger.ts';
import { sendError, sendNotFound, sendRequestError } from '../errors.ts';
import { getCollectionOr404, getIdOr400 } from './params.ts';

export async function createDocument(req: Request, res: Response): Promise<void> {
  const collection = getCollectionOr404(req, res);
  if (!collection) return;
  if (!collection.createBodySchema) {
    sendError(res, 404, `No create on ${collection.name}`);
    return;
  }
  const body = collection.createBodySchema.safeParse(req.body);
  if (!body.success) {
    sendRequestError(res, body.error);
    return;
  }
  await saveDocument(res, collection, new collection.model(body.data) as AdminDocument);
}

/** The body holds any part of the fields that the collection lets the admin write. */
export async function updateDocument(req: Request, res: Response): Promise<void> {
  const collection = getCollectionOr404(req, res);
  if (!collection) return;
  if (!collection.updateBodySchema) {
    sendError(res, 404, `No update on ${collection.name}`);
    return;
  }
  const id = getIdOr400(req, res);
  if (!id) return;
  const body = collection.updateBodySchema.partial().safeParse(req.body);
  if (!body.success) {
    sendRequestError(res, body.error);
    return;
  }
  const doc = await collection.model.findById<AdminDocument>(id);
  if (!doc) {
    sendNotFound(res);
    return;
  }
  await saveDocument(res, collection, doc.set(body.data));
}

export async function deleteDocument(req: Request, res: Response): Promise<void> {
  const collection = getCollectionOr404(req, res);
  const id = collection && getIdOr400(req, res);
  if (!collection || !id) return;
  if (await deleteById(collection, id)) res.status(204).end();
  else sendNotFound(res);
}

/** Answers how many of the documents existed. */
export async function deleteDocuments(req: Request, res: Response): Promise<void> {
  const collection = getCollectionOr404(req, res);
  if (!collection) return;
  const body = bulkDeleteBodySchema.safeParse(req.body);
  if (!body.success) {
    sendRequestError(res, body.error);
    return;
  }
  let deleted = 0;
  for (const id of body.data.ids) {
    if (await deleteById(collection, id)) deleted++;
  }
  res.json({ deleted } satisfies AdminBulkDeleteResponse);
}

/** Validates, saves and answers the document, or answers why it is refused. */
async function saveDocument(res: Response, collection: AdminCollection, doc: AdminDocument): Promise<void> {
  const isCreation = doc.isNew;
  // a path set to the value it had is not one of them
  const modifiedPaths = doc.directModifiedPaths();
  try {
    await doc.validate();
    await collection.beforeSave?.(doc);
    await saveOrUndo(collection, doc);
  } catch (error) {
    if (sendRequestError(res, error)) return;
    throw error;
  }
  collection.afterWrite?.(doc, modifiedPaths);
  res.status(isCreation ? 201 : 200).json(doc);
}

/** Undoes what `beforeSave` wrote outside MongoDB when a new document cannot be saved. */
async function saveOrUndo(collection: AdminCollection, doc: AdminDocument): Promise<void> {
  try {
    await doc.save();
  } catch (error) {
    if (doc.isNew) await undoCreation(collection, doc);
    throw error;
  }
}

async function undoCreation(collection: AdminCollection, doc: AdminDocument): Promise<void> {
  try {
    await collection.onCreateFailed?.(doc);
  } catch (error) {
    logError({}, 'Admin create undo error', error);
  }
}

/** Returns false when the document does not exist. */
async function deleteById(collection: AdminCollection, id: string): Promise<boolean> {
  const doc = await collection.model.findOneAndDelete<AdminDocument>({ _id: id });
  if (!doc) return false;
  collection.afterWrite?.(doc, []);
  return true;
}
