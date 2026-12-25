/**
 * The writes go through save() and findOneAndDelete, one document at a time, so that the hooks of the models run.
 * Avoid findOneAndUpdate: it skips the save hooks, and does not tell which paths changed.
 */
import type { AdminBulkDeleteResponse } from '@cv-assistant/contract/admin.ts';
import type { Request, Response } from 'express';

import type { AdminDocument, AdminResource } from '../../../controllers/adminController/resources/types.ts';

import { bulkDeleteBodySchema } from '../../../controllers/adminController/requestSchemas/index.ts';
import { logError } from '../../../utils/logger.ts';
import { sendError, sendNotFound, sendRequestError } from '../errors.ts';
import { getIdOr400, getResourceOr404 } from './params.ts';

export async function createDocument(req: Request, res: Response): Promise<void> {
  const resource = getResourceOr404(req, res);
  if (!resource) return;
  if (!resource.createBodySchema) {
    sendError(res, 404, `No create on ${resource.name}`);
    return;
  }
  const body = resource.createBodySchema.safeParse(req.body);
  if (!body.success) {
    sendRequestError(res, body.error);
    return;
  }
  await saveDocument(res, resource, new resource.model(body.data) as AdminDocument);
}

/** The body holds any part of the fields that the collection lets the admin write. */
export async function updateDocument(req: Request, res: Response): Promise<void> {
  const resource = getResourceOr404(req, res);
  if (!resource) return;
  if (!resource.updateBodySchema) {
    sendError(res, 404, `No update on ${resource.name}`);
    return;
  }
  const id = getIdOr400(req, res);
  if (!id) return;
  const body = resource.updateBodySchema.partial().safeParse(req.body);
  if (!body.success) {
    sendRequestError(res, body.error);
    return;
  }
  const doc = await resource.model.findById<AdminDocument>(id);
  if (!doc) {
    sendNotFound(res);
    return;
  }
  await saveDocument(res, resource, doc.set(body.data));
}

export async function deleteDocument(req: Request, res: Response): Promise<void> {
  const resource = getResourceOr404(req, res);
  const id = resource && getIdOr400(req, res);
  if (!resource || !id) return;
  if (await deleteById(resource, id)) res.status(204).end();
  else sendNotFound(res);
}

/** Answers how many of the documents existed. */
export async function deleteDocuments(req: Request, res: Response): Promise<void> {
  const resource = getResourceOr404(req, res);
  if (!resource) return;
  const body = bulkDeleteBodySchema.safeParse(req.body);
  if (!body.success) {
    sendRequestError(res, body.error);
    return;
  }
  let deleted = 0;
  for (const id of body.data.ids) {
    if (await deleteById(resource, id)) deleted++;
  }
  res.json({ deleted } satisfies AdminBulkDeleteResponse);
}

/** Validates, saves and answers the document, or answers why it is refused. */
async function saveDocument(res: Response, resource: AdminResource, doc: AdminDocument): Promise<void> {
  const isCreation = doc.isNew;
  // a path set to the value it had is not one of them
  const modifiedPaths = doc.directModifiedPaths();
  try {
    await doc.validate();
    await resource.beforeSave?.(doc);
    await saveOrUndo(resource, doc);
  } catch (error) {
    if (sendRequestError(res, error)) return;
    throw error;
  }
  resource.afterWrite?.(doc, modifiedPaths);
  res.status(isCreation ? 201 : 200).json(doc);
}

/** Undoes what `beforeSave` wrote outside MongoDB when a new document cannot be saved. */
async function saveOrUndo(resource: AdminResource, doc: AdminDocument): Promise<void> {
  try {
    await doc.save();
  } catch (error) {
    if (doc.isNew) await undoCreation(resource, doc);
    throw error;
  }
}

async function undoCreation(resource: AdminResource, doc: AdminDocument): Promise<void> {
  try {
    await resource.onCreateFailed?.(doc);
  } catch (error) {
    logError({}, 'Admin create undo error', error);
  }
}

/** Returns false when the document does not exist. */
async function deleteById(resource: AdminResource, id: string): Promise<boolean> {
  const doc = await resource.model.findOneAndDelete<AdminDocument>({ _id: id });
  if (!doc) return false;
  resource.afterWrite?.(doc, []);
  return true;
}
